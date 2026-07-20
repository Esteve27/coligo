import 'package:flutter/foundation.dart' show kIsWeb;

/// Environnements applicatifs mobiles.
enum AppEnv { local, staging, production }

/// Configuration runtime de l'app mobile (base URL API, environnement).
///
/// La base URL est surchargeable au build via `--dart-define=API_BASE_URL=...`,
/// sinon une valeur par défaut selon l'environnement est utilisée.
///
/// ⚠️ L'API ColiGo expose un préfixe global **`/api/v1`** : la base URL DOIT
/// l'inclure (comme `NEXT_PUBLIC_API_URL` côté web).
class AppConfig {
  const AppConfig({
    required this.env,
    required this.apiBaseUrl,
    required this.webBaseUrl,
  });

  final AppEnv env;
  final String apiBaseUrl;

  /// Base URL du **site web** ColiGo (sans `/api`). Sert aux redirections web
  /// (ex. vérification KYC, dont l'upload de document reste web-only).
  final String webBaseUrl;

  static const String _defineBaseUrl =
      String.fromEnvironment('API_BASE_URL', defaultValue: '');
  static const String _defineWebUrl =
      String.fromEnvironment('WEB_BASE_URL', defaultValue: '');
  static const String _defineEnv =
      String.fromEnvironment('APP_ENV', defaultValue: 'local');

  /// URL de la page de vérification d'identité côté web ColiGo.
  Uri get kycUri => Uri.parse('$webBaseUrl/kyc');

  /// Résout la config depuis les `--dart-define`, avec des défauts sûrs.
  ///
  /// Note Android émulateur : `localhost` du téléphone ≠ machine hôte. Utiliser
  /// `10.0.2.2` (émulateur Android) ou l'IP LAN pour joindre un backend local.
  factory AppConfig.resolve() {
    final env = switch (_defineEnv) {
      'production' => AppEnv.production,
      'staging' => AppEnv.staging,
      _ => AppEnv.local,
    };

    final defaultBaseUrl = switch (env) {
      AppEnv.production => 'https://api.coligo.example/api/v1',
      AppEnv.staging => 'https://api-staging.coligo.example/api/v1',
      AppEnv.local => 'http://10.0.2.2:4000/api/v1',
    };

    // URL du site web ColiGo (redirection KYC). En local, la valeur dépend de la
    // plateforme : Flutter Web/Chrome joint la machine hôte via `localhost`,
    // tandis que l'émulateur Android doit passer par `10.0.2.2`. On ne hardcode
    // donc JAMAIS `10.0.2.2` pour le Web.
    // TODO(coligo): remplacer par les domaines web officiels ColiGo une fois
    // connus (staging/production alignés sur `*.coligo.example` par défaut).
    const localWebUrl =
        kIsWeb ? 'http://localhost:3000' : 'http://10.0.2.2:3000';
    final defaultWebUrl = switch (env) {
      AppEnv.production => 'https://coligo.example',
      AppEnv.staging => 'https://staging.coligo.example',
      AppEnv.local => localWebUrl,
    };

    final baseUrl = _defineBaseUrl.isNotEmpty ? _defineBaseUrl : defaultBaseUrl;
    final webUrl = _defineWebUrl.isNotEmpty ? _defineWebUrl : defaultWebUrl;

    return AppConfig(env: env, apiBaseUrl: baseUrl, webBaseUrl: webUrl);
  }

  bool get isProduction => env == AppEnv.production;
}
