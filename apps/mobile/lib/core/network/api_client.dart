import 'package:dio/dio.dart';

import '../config/app_config.dart';
import '../storage/secure_storage.dart';
import 'api_exception.dart';

/// Client HTTP mobile ColiGo (squelette).
///
/// - `baseUrl` = `AppConfig.apiBaseUrl` (inclut `/api/v1`) ;
/// - injecte `Authorization: Bearer <token>` depuis le stockage sécurisé ;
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
      ),
    );
  }

  final Dio _dio;
  final SecureStorage _storage;

  Future<dynamic> get(String path, {Map<String, dynamic>? query}) =>
      _request(() => _dio.get(path, queryParameters: query));

  Future<dynamic> post(String path, {Object? body}) =>
      _request(() => _dio.post(path, data: body));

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
