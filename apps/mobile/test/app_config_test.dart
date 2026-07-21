// Tests de configuration d'environnement (AppConfig).
//
// `flutter test` s'exécute sur la VM Dart (kIsWeb == false) et sans
// `--dart-define` : `AppConfig.resolve()` retombe donc sur les défauts LOCAL
// Android (hôte 10.0.2.2). On vérifie ce contrat + la dérivation de kycUri.

import 'package:flutter_test/flutter_test.dart';

import 'package:coligo_mobile/core/config/app_config.dart';

void main() {
  group('AppConfig.resolve (défauts local, VM non-web)', () {
    test('env = local et hôte local = 10.0.2.2 (non-web)', () {
      final c = AppConfig.resolve();
      expect(c.env, AppEnv.local);
      // Sur la VM de test (kIsWeb == false), l'hôte local est 10.0.2.2.
      expect(c.apiBaseUrl, 'http://10.0.2.2:4000/api/v1');
      expect(c.webBaseUrl, 'http://10.0.2.2:3000');
      expect(c.isProduction, isFalse);
    });

    test('la base API inclut bien le préfixe /api/v1', () {
      expect(AppConfig.resolve().apiBaseUrl, endsWith('/api/v1'));
    });
  });

  group('AppConfig (valeurs explicites)', () {
    test('kycUri dérive de webBaseUrl sans double slash', () {
      const c = AppConfig(
        env: AppEnv.production,
        apiBaseUrl: 'https://api.coligo.app/api/v1',
        webBaseUrl: 'https://coligo.app',
      );
      expect(c.kycUri.toString(), 'https://coligo.app/kyc');
      expect(c.isProduction, isTrue);
    });
  });
}
