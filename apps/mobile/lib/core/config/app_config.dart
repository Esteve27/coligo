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
  const AppConfig({required this.env, required this.apiBaseUrl});

  final AppEnv env;
  final String apiBaseUrl;

  static const String _defineBaseUrl =
      String.fromEnvironment('API_BASE_URL', defaultValue: '');
  static const String _defineEnv =
      String.fromEnvironment('APP_ENV', defaultValue: 'local');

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

    final baseUrl = _defineBaseUrl.isNotEmpty ? _defineBaseUrl : defaultBaseUrl;

    return AppConfig(env: env, apiBaseUrl: baseUrl);
  }

  bool get isProduction => env == AppEnv.production;
}
