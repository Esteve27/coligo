// Tests de l'état de session (SessionController) avec un AuthService factice —
// aucune dépendance réseau ni stockage réel.

import 'package:flutter_test/flutter_test.dart';

import 'package:coligo_mobile/features/auth/auth_service.dart';
import 'package:coligo_mobile/features/auth/session_controller.dart';
import 'package:coligo_mobile/shared/models/auth_user.dart';

const _sampleUser = AuthUser(
  id: 'u-1',
  firstName: 'Grace',
  lastName: 'Hopper',
  email: 'grace@example.com',
);

/// AuthService factice : restaure « déconnecté » par défaut, renvoie un
/// utilisateur connu sur login/register/update.
class _FakeAuthService implements AuthService {
  _FakeAuthService({this.restored});

  final AuthUser? restored;
  bool loggedOut = false;

  @override
  Future<AuthUser?> restore() async => restored;

  @override
  Future<AuthUser> login({
    required String email,
    required String password,
  }) async =>
      _sampleUser;

  @override
  Future<AuthUser> register({
    required String firstName,
    required String lastName,
    required String email,
    required String password,
    String? phone,
    String? country,
    String? city,
  }) async =>
      _sampleUser;

  @override
  Future<AuthUser> me() async => _sampleUser;

  @override
  Future<AuthUser> updateProfile({
    required String userId,
    String? firstName,
    String? lastName,
    String? phone,
    String? country,
    String? city,
  }) async =>
      AuthUser(
        id: userId,
        firstName: firstName ?? _sampleUser.firstName,
        lastName: _sampleUser.lastName,
        email: _sampleUser.email,
        phone: phone,
      );

  @override
  Future<void> logout() async {
    loggedOut = true;
  }
}

Future<void> _settle(SessionController c) =>
    Future<void>.delayed(Duration.zero);

void main() {
  test('démarre en unknown puis passe unauthenticated sans token', () async {
    final controller = SessionController(_FakeAuthService());
    // Le constructeur lance restore() : au premier tick, état encore unknown.
    await _settle(controller);
    expect(controller.state.status, SessionStatus.unauthenticated);
    expect(controller.state.isAuthenticated, isFalse);
  });

  test('restaure une session existante', () async {
    final controller =
        SessionController(_FakeAuthService(restored: _sampleUser));
    await _settle(controller);
    expect(controller.state.status, SessionStatus.authenticated);
    expect(controller.state.user?.email, 'grace@example.com');
  });

  test('login authentifie l\'utilisateur', () async {
    final controller = SessionController(_FakeAuthService());
    await _settle(controller);
    await controller.login(email: 'x@y.z', password: 'secret123');
    expect(controller.state.isAuthenticated, isTrue);
    expect(controller.state.user?.firstName, 'Grace');
  });

  test('updateUser met à jour l\'utilisateur en mémoire', () async {
    final controller =
        SessionController(_FakeAuthService(restored: _sampleUser));
    await _settle(controller);
    await controller.updateUser(firstName: 'Ada', phone: '+100');
    expect(controller.state.user?.firstName, 'Ada');
    expect(controller.state.user?.phone, '+100');
  });

  test('logout déconnecte et révoque côté service', () async {
    final fake = _FakeAuthService(restored: _sampleUser);
    final controller = SessionController(fake);
    await _settle(controller);
    await controller.logout();
    expect(controller.state.status, SessionStatus.unauthenticated);
    expect(fake.loggedOut, isTrue);
  });
}
