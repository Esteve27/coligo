# ColiGo Mobile (Flutter — Android + iOS)

Application mobile ColiGo. **Modèle compte unique** : un seul compte envoie des
colis ET publie des trajets (`sender`/`traveler` = rôles transactionnels, jamais
des types de comptes). Le web utilisateur est la **référence** (voir
`docs/mobile/`).

## Prérequis

- Flutter SDK ≥ 3.22 (Dart ≥ 3.4) — https://docs.flutter.dev/get-started/install
- Android : Android Studio + SDK (émulateur ou appareil).
- iOS : **macOS + Xcode obligatoires** (impossible de builder iOS sur Windows).

## 1) Générer les dossiers de plateforme (une seule fois)

Le dépôt versionne uniquement `lib/`, `pubspec.yaml` et la config. Les dossiers
`android/` et `ios/` se génèrent avec Flutter (ils ne sont pas commités) :

```bash
cd apps/mobile
flutter create --platforms=android,ios \
  --org com.coligo --project-name coligo_mobile .
```

Puis fixer les identifiants d'application :
- **Android** `applicationId` : `com.coligo.app` (dans `android/app/build.gradle`).
- **iOS** `PRODUCT_BUNDLE_IDENTIFIER` : `com.coligo.app` (Xcode / `ios/Runner.xcodeproj`).

## 2) Dépendances

```bash
flutter pub get
flutter analyze
```

## 3) Lancer

```bash
# API locale : sur émulateur Android, l'hôte est 10.0.2.2 (pas localhost).
flutter run --dart-define=APP_ENV=local \
  --dart-define=API_BASE_URL=http://10.0.2.2:4000/api/v1

# Staging
flutter run --dart-define=APP_ENV=staging \
  --dart-define=API_BASE_URL=https://api-staging.coligo.example/api/v1
```

> ⚠️ L'API expose un préfixe global `/api/v1` : `API_BASE_URL` DOIT l'inclure.

## Architecture

```
lib/
  main.dart                 # ProviderScope + ColiGoApp
  app/
    coligo_app.dart         # MaterialApp.router (thème, i18n FR/EN)
    router.dart             # go_router + garde d'auth
    main_shell.dart         # navigation basse (5 onglets, identique pour tous)
    theme.dart              # thème aligné sur le web (bleu/cyan, cartes premium)
    providers.dart          # Riverpod : config, storage, apiClient, session
  core/
    config/app_config.dart  # baseUrl configurable (dart-define)
    network/                # api_client (Dio + Authorization), api_exception
    storage/secure_storage  # Keychain (iOS) / Keystore (Android)
  features/
    auth/ home/ account/ parcels/ trips/ bookings/ wallet/
    messages/ notifications/ kyc/ support/ legal/ marketplace/
  shared/
    i18n/ models/ widgets/
```

Détails : `docs/mobile/phase-65-flutter-architecture.md`.
