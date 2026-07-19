import '../../core/network/api_client.dart';
import '../../core/storage/secure_storage.dart';
import '../../shared/models/auth_user.dart';

/// Service d'authentification — s'appuie sur l'API ColiGo existante.
///
/// Endpoints réels utilisés (aucun inventé — cf. `docs/mobile/mobile-api-contract.md`) :
/// - `POST /auth/register` → `{ user, accessToken, refreshToken }` ;
/// - `POST /auth/login`    → `{ user, accessToken, refreshToken }` ;
/// - `GET  /users/me`      → profil courant ;
/// - `PATCH /users/:id`    → mise à jour de son propre profil ;
/// - `POST /auth/logout`   `{ refreshToken }` → révoque le refresh côté serveur.
///
/// Les jetons (access + refresh) sont stockés dans le stockage sécurisé
/// (Keychain / Keystore) — **jamais** en clair.
class AuthService {
  AuthService({required ApiClient client, required SecureStorage storage})
      : _client = client,
        _storage = storage;

  final ApiClient _client;
  final SecureStorage _storage;

  String? _extractAccessToken(dynamic data) {
    if (data is! Map) return null;
    return (data['accessToken'] ??
            data['access_token'] ??
            (data['tokens'] is Map ? data['tokens']['accessToken'] : null))
        ?.toString();
  }

  String? _extractRefreshToken(dynamic data) {
    if (data is! Map) return null;
    return (data['refreshToken'] ??
            data['refresh_token'] ??
            (data['tokens'] is Map ? data['tokens']['refreshToken'] : null))
        ?.toString();
  }

  Future<AuthUser> login({
    required String email,
    required String password,
  }) async {
    final data = await _client.post(
      '/auth/login',
      body: {'email': email, 'password': password},
    );
    return _completeAuth(data);
  }

  Future<AuthUser> register({
    required String firstName,
    required String lastName,
    required String email,
    required String password,
    String? phone,
    String? country,
    String? city,
  }) async {
    // Compte unique : aucun `role` envoyé (défaut backend = sender, sans effet).
    // ⚠️ ValidationPipe en forbidNonWhitelisted : n'envoyer QUE des champs connus.
    final data = await _client.post('/auth/register', body: {
      'firstName': firstName,
      'lastName': lastName,
      'email': email,
      'password': password,
      if (phone != null && phone.isNotEmpty) 'phone': phone,
      if (country != null && country.isNotEmpty) 'country': country,
      if (city != null && city.isNotEmpty) 'city': city,
    });
    return _completeAuth(data);
  }

  Future<AuthUser> _completeAuth(dynamic data) async {
    final accessToken = _extractAccessToken(data);
    final refreshToken = _extractRefreshToken(data);
    if (accessToken != null) {
      await _storage.writeToken(accessToken);
    }
    if (refreshToken != null) {
      await _storage.writeRefreshToken(refreshToken);
    }
    final userJson = (data is Map && data['user'] is Map)
        ? Map<String, dynamic>.from(data['user'] as Map)
        : <String, dynamic>{};
    return AuthUser.fromJson(userJson);
  }

  /// Restaure la session au démarrage : renvoie l'utilisateur si un token valide
  /// existe, sinon `null`. Aucune exception ne remonte (pas de crash au boot).
  Future<AuthUser?> restore() async {
    final token = await _storage.readToken();
    if (token == null || token.isEmpty) return null;
    try {
      final me = await _client.get('/users/me');
      if (me is Map && me.isNotEmpty) {
        return AuthUser.fromJson(Map<String, dynamic>.from(me));
      }
      return null;
    } catch (_) {
      // Token invalide/expiré (et refresh impossible) : on repart déconnecté.
      await _storage.clear();
      return null;
    }
  }

  /// Recharge le profil courant depuis l'API (`GET /users/me`).
  Future<AuthUser> me() async {
    final me = await _client.get('/users/me');
    return AuthUser.fromJson(
      me is Map ? Map<String, dynamic>.from(me) : <String, dynamic>{},
    );
  }

  /// Met à jour son propre profil (`PATCH /users/:id`).
  ///
  /// ⚠️ Le backend ignore silencieusement les champs réservés (`email`, `role`,
  /// `isKycVerified`…) et répond `200` avec la valeur **inchangée**. On relit
  /// donc la réponse plutôt que de supposer que le `PATCH` a tout appliqué.
  Future<AuthUser> updateProfile({
    required String userId,
    String? firstName,
    String? lastName,
    String? phone,
    String? country,
    String? city,
  }) async {
    final body = <String, dynamic>{
      if (firstName != null) 'firstName': firstName,
      if (lastName != null) 'lastName': lastName,
      if (phone != null) 'phone': phone,
      if (country != null) 'country': country,
      if (city != null) 'city': city,
    };
    final data = await _client.patch('/users/$userId', body: body);
    if (data is Map && data.isNotEmpty) {
      return AuthUser.fromJson(Map<String, dynamic>.from(data));
    }
    // Réponse inattendue : on relit le profil pour rester cohérent.
    return me();
  }

  /// Déconnexion : révoque le refresh côté serveur puis purge le stockage local.
  Future<void> logout() async {
    final refreshToken = await _storage.readRefreshToken();
    try {
      await _client.post(
        '/auth/logout',
        body: {if (refreshToken != null) 'refreshToken': refreshToken},
      );
    } catch (_) {
      // On nettoie la session locale quoi qu'il arrive.
    }
    await _storage.clear();
  }
}
