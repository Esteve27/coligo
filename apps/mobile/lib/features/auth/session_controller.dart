import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../shared/models/auth_user.dart';
import 'auth_service.dart';

enum SessionStatus { unknown, authenticated, unauthenticated }

/// État de session immuable.
class SessionState {
  const SessionState({required this.status, this.user});

  final SessionStatus status;
  final AuthUser? user;

  bool get isAuthenticated => status == SessionStatus.authenticated;

  const SessionState.unknown()
      : status = SessionStatus.unknown,
        user = null;
}

/// Gère la session : restauration au démarrage, login/register, logout,
/// mise à jour du profil. Les erreurs API (`ApiException`) **remontent** aux
/// écrans, qui affichent le message et gèrent leur propre état de chargement.
class SessionController extends StateNotifier<SessionState> {
  SessionController(this._auth) : super(const SessionState.unknown()) {
    restore();
  }

  final AuthService _auth;

  Future<void> restore() async {
    final user = await _auth.restore();
    state = user != null
        ? SessionState(status: SessionStatus.authenticated, user: user)
        : const SessionState(status: SessionStatus.unauthenticated);
  }

  Future<void> login({required String email, required String password}) async {
    final user = await _auth.login(email: email, password: password);
    state = SessionState(status: SessionStatus.authenticated, user: user);
  }

  Future<void> register({
    required String firstName,
    required String lastName,
    required String email,
    required String password,
    String? phone,
    String? country,
    String? city,
  }) async {
    final user = await _auth.register(
      firstName: firstName,
      lastName: lastName,
      email: email,
      password: password,
      phone: phone,
      country: country,
      city: city,
    );
    // L'API renvoie un token : on connecte directement l'utilisateur.
    state = SessionState(status: SessionStatus.authenticated, user: user);
  }

  /// Met à jour le profil courant puis rafraîchit l'utilisateur en mémoire.
  Future<void> updateUser({
    String? firstName,
    String? lastName,
    String? phone,
    String? country,
    String? city,
  }) async {
    final current = state.user;
    if (current == null) return;
    final updated = await _auth.updateProfile(
      userId: current.id,
      firstName: firstName,
      lastName: lastName,
      phone: phone,
      country: country,
      city: city,
    );
    state = SessionState(status: SessionStatus.authenticated, user: updated);
  }

  Future<void> logout() async {
    await _auth.logout();
    state = const SessionState(status: SessionStatus.unauthenticated);
  }
}
