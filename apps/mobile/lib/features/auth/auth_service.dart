import '../../core/network/api_client.dart';
import '../../core/storage/secure_storage.dart';
import '../../shared/models/auth_user.dart';

/// Service d'authentification (squelette) — s'appuie sur l'API ColiGo existante.
///
/// Endpoints (déjà en place côté backend) :
/// - `POST /auth/register` (le champ `role` n'est PAS envoyé — compte unique) ;
/// - `POST /auth/login` ;
/// - `GET  /users/me` (profil courant) ;
/// - `POST /auth/logout`.
///
/// Le token est stocké dans le stockage sécurisé (Keychain / Keystore).
class AuthService {
  AuthService({required ApiClient client, required SecureStorage storage})
      : _client = client,
        _storage = storage;

  final ApiClient _client;
  final SecureStorage _storage;

  String? _extractToken(dynamic data) {
    if (data is! Map) return null;
    return (data['accessToken'] ??
            data['access_token'] ??
            (data['tokens'] is Map ? data['tokens']['accessToken'] : null))
        ?.toString();
  }

  Future<AuthUser> login({required String email, required String password}) async {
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
    String? country,
    String? city,
  }) async {
    // Compte unique : aucun `role` envoyé (défaut backend = sender, sans effet).
    final data = await _client.post('/auth/register', body: {
      'firstName': firstName,
      'lastName': lastName,
      'email': email,
      'password': password,
      if (country != null) 'country': country,
      if (city != null) 'city': city,
    });
    return _completeAuth(data);
  }

  Future<AuthUser> _completeAuth(dynamic data) async {
    final token = _extractToken(data);
    if (token != null) {
      await _storage.writeToken(token);
    }
    final userJson = (data is Map && data['user'] is Map)
        ? Map<String, dynamic>.from(data['user'] as Map)
        : <String, dynamic>{};
    return AuthUser.fromJson(userJson);
  }

  /// Restaure la session au démarrage : renvoie l'utilisateur si un token valide
  /// existe, sinon `null`.
  Future<AuthUser?> restore() async {
    final token = await _storage.readToken();
    if (token == null || token.isEmpty) return null;
    try {
      final me = await _client.get('/users/me');
      if (me is Map) {
        return AuthUser.fromJson(Map<String, dynamic>.from(me));
      }
      return null;
    } catch (_) {
      // Token invalide/expiré : on repart déconnecté.
      await _storage.clear();
      return null;
    }
  }

  Future<void> logout() async {
    try {
      await _client.post('/auth/logout');
    } catch (_) {
      // On nettoie la session locale quoi qu'il arrive.
    }
    await _storage.clear();
  }
}
