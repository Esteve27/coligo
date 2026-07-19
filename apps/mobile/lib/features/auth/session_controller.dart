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

/// Gère la session : restauration au démarrage, login/register, logout.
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
    String? country,
    String? city,
  }) async {
    final user = await _auth.register(
      firstName: firstName,
      lastName: lastName,
      email: email,
      password: password,
      country: country,
      city: city,
    );
    state = SessionState(status: SessionStatus.authenticated, user: user);
  }

  Future<void> logout() async {
    await _auth.logout();
    state = const SessionState(status: SessionStatus.unauthenticated);
  }
}
