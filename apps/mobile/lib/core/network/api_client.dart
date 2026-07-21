import 'package:dio/dio.dart';

import '../config/app_config.dart';
import '../storage/secure_storage.dart';
import 'api_exception.dart';

/// Client HTTP mobile ColiGo.
///
/// - `baseUrl` = `AppConfig.apiBaseUrl` (inclut `/api/v1`) ;
/// - injecte `Authorization: Bearer <token>` depuis le stockage sécurisé ;
/// - **rafraîchit** automatiquement l'access token sur `401` via
///   `POST /auth/refresh` (un seul appel concurrent), puis rejoue la requête ;
/// - timeouts raisonnables ;
/// - normalise les erreurs en [ApiException] avec un message propre.
///
/// Les services de features (auth, parcels, trips…) s'appuient dessus.
class ApiClient {
  ApiClient({required AppConfig config, required SecureStorage storage})
      : _storage = storage,
        _dio = Dio(
          BaseOptions(
            baseUrl: config.apiBaseUrl,
            connectTimeout: const Duration(seconds: 15),
            receiveTimeout: const Duration(seconds: 20),
            contentType: 'application/json',
          ),
        ) {
    _dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          final token = await _storage.readToken();
          if (token != null && token.isNotEmpty) {
            options.headers['Authorization'] = 'Bearer $token';
          }
          handler.next(options);
        },
        onError: (error, handler) async {
          final response = await _maybeRefreshAndRetry(error);
          if (response != null) {
            handler.resolve(response);
            return;
          }
          handler.next(error);
        },
      ),
    );
  }

  final Dio _dio;
  final SecureStorage _storage;

  /// Verrou single-flight : un seul rafraîchissement à la fois. Les requêtes
  /// concurrentes qui reçoivent un 401 attendent le même appel `/auth/refresh`.
  Future<bool>? _refreshing;

  Future<dynamic> get(String path, {Map<String, dynamic>? query}) =>
      _request(() => _dio.get(path, queryParameters: query));

  Future<dynamic> post(String path, {Object? body}) =>
      _request(() => _dio.post(path, data: body));

  /// POST **multipart** : un fichier binaire (`file`) + champs texte optionnels.
  /// Utilisé par l'upload KYC (`POST /kyc/uploads`). Les octets ne sont ni
  /// journalisés ni conservés ; seul le serveur stocke le fichier.
  Future<dynamic> postMultipart(
    String path, {
    required List<int> fileBytes,
    required String filename,
    Map<String, dynamic> fields = const {},
  }) {
    final form = FormData.fromMap({
      ...fields,
      'file': MultipartFile.fromBytes(fileBytes, filename: filename),
    });
    return _request(() => _dio.post(path, data: form));
  }

  Future<dynamic> patch(String path, {Object? body}) =>
      _request(() => _dio.patch(path, data: body));

  Future<dynamic> delete(String path, {Object? body}) =>
      _request(() => _dio.delete(path, data: body));

  Future<dynamic> _request(Future<Response<dynamic>> Function() run) async {
    try {
      final response = await run();
      return response.data;
    } on DioException catch (error) {
      throw _mapError(error);
    }
  }

  /// Sur `401`, tente un unique refresh puis rejoue la requête initiale.
  /// Renvoie la réponse rejouée en cas de succès, sinon `null` (l'erreur suit
  /// son cours normal).
  Future<Response<dynamic>?> _maybeRefreshAndRetry(DioException error) async {
    final requestOptions = error.requestOptions;
    final path = requestOptions.path;
    final isAuthFlow = path.contains('/auth/login') ||
        path.contains('/auth/register') ||
        path.contains('/auth/refresh');

    // On ne rejoue pas les appels d'auth eux-mêmes, ni un retry déjà tenté.
    if (error.response?.statusCode != 401 ||
        isAuthFlow ||
        requestOptions.extra['__retried'] == true) {
      return null;
    }

    final refreshed = await _refreshToken();
    if (!refreshed) return null;

    final token = await _storage.readToken();
    try {
      return await _dio.request<dynamic>(
        requestOptions.path,
        data: requestOptions.data,
        queryParameters: requestOptions.queryParameters,
        options: Options(
          method: requestOptions.method,
          headers: {
            ...requestOptions.headers,
            if (token != null) 'Authorization': 'Bearer $token',
          },
          extra: {...requestOptions.extra, '__retried': true},
        ),
      );
    } on DioException {
      return null;
    }
  }

  /// Rafraîchit le couple de jetons via `POST /auth/refresh` (single-flight).
  Future<bool> _refreshToken() {
    return _refreshing ??= _performRefresh().whenComplete(() {
      _refreshing = null;
    });
  }

  Future<bool> _performRefresh() async {
    final refreshToken = await _storage.readRefreshToken();
    if (refreshToken == null || refreshToken.isEmpty) return false;
    try {
      // Client nu (sans intercepteur) pour éviter toute récursion.
      final bare = Dio(BaseOptions(baseUrl: _dio.options.baseUrl));
      final res = await bare.post<dynamic>(
        '/auth/refresh',
        data: {'refreshToken': refreshToken},
      );
      final data = res.data;
      final newAccess = (data is Map ? data['accessToken'] : null)?.toString();
      final newRefresh = (data is Map ? data['refreshToken'] : null)?.toString();
      if (newAccess == null || newAccess.isEmpty) return false;
      await _storage.writeToken(newAccess);
      // Rotation : toujours remplacer le refresh stocké s'il est renvoyé.
      if (newRefresh != null && newRefresh.isNotEmpty) {
        await _storage.writeRefreshToken(newRefresh);
      }
      return true;
    } catch (_) {
      // Refresh invalide/expiré : on purge pour repartir déconnecté.
      await _storage.clear();
      return false;
    }
  }

  /// Traduit une erreur Dio en message utilisateur propre.
  ///
  /// Le backend renvoie déjà des messages propres (les erreurs Stripe sont
  /// masquées côté serveur, PHASE 62). On récupère `message` s'il existe, sinon
  /// un message générique — jamais de payload brut.
  ApiException _mapError(DioException error) {
    final status = error.response?.statusCode;
    final data = error.response?.data;

    String? message;
    if (data is Map && data['message'] != null) {
      final raw = data['message'];
      message = raw is List ? raw.join(', ') : raw.toString();
    }

    if (error.type == DioExceptionType.connectionTimeout ||
        error.type == DioExceptionType.receiveTimeout ||
        error.type == DioExceptionType.connectionError) {
      message ??= 'Connexion au serveur impossible. Réessayez plus tard.';
    }

    message ??= 'Une erreur est survenue. Réessayez plus tard.';

    return ApiException(
      message: message,
      statusCode: status,
      code: (data is Map && data['code'] != null) ? '${data['code']}' : null,
    );
  }
}
