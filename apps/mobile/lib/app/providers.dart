import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/config/app_config.dart';
import '../core/network/api_client.dart';
import '../core/storage/secure_storage.dart';
import '../features/auth/auth_service.dart';
import '../features/auth/session_controller.dart';

/// Configuration résolue (base URL, environnement).
final appConfigProvider = Provider<AppConfig>((ref) => AppConfig.resolve());

/// Stockage sécurisé (Keychain / Keystore).
final secureStorageProvider = Provider<SecureStorage>((ref) => SecureStorage());

/// Client HTTP partagé.
final apiClientProvider = Provider<ApiClient>((ref) {
  return ApiClient(
    config: ref.watch(appConfigProvider),
    storage: ref.watch(secureStorageProvider),
  );
});

/// Service d'authentification (login/register/me/logout).
final authServiceProvider = Provider<AuthService>((ref) {
  return AuthService(
    client: ref.watch(apiClientProvider),
    storage: ref.watch(secureStorageProvider),
  );
});

/// État de session (restauration au démarrage, login, logout).
final sessionProvider =
    StateNotifierProvider<SessionController, SessionState>((ref) {
  return SessionController(ref.watch(authServiceProvider));
});

/// Langue de l'app (FR par défaut). Peut être changée depuis Compte.
final localeProvider = StateProvider<Locale>((ref) => const Locale('fr'));
