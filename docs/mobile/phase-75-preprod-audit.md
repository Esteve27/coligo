# PHASE 75 — Audit préproduction mobile ColiGo (release readiness)

**Date :** 2026-07-21 · **Base :** commit `31650dc`. **Nature :** audit + 2
corrections de configuration/tests ciblées. Aucun backend/web/admin,
route/endpoint/service/provider métier touché. **Rien commité.**

## 1. Identité application

| Élément | Valeur | Verdict |
|---|---|---|
| Nom affiché Android | `android:label="ColiGo"` | ✅ |
| Nom affiché iOS | `CFBundleDisplayName = ColiGo` | ✅ |
| `applicationId` Android | `com.coligo.app` | ✅ cohérent |
| `namespace` Android | `com.coligo.app` | ✅ |
| Bundle id iOS | `PRODUCT_BUNDLE_IDENTIFIER = com.coligo.app` | ✅ cohérent |
| `CFBundleName` iOS | `coligo_mobile` (nom de module, non affiché) | ℹ️ ok |
| Version | `0.1.0+1` (versionName 0.1.0 / versionCode 1) | ⚠️ à incrémenter pour release |

## 2. Android

- **`AndroidManifest.xml` (main)** : ne déclarait **aucune** permission. Les
  manifests `debug`/`profile` déclarent `INTERNET` (outillage Flutter) mais **ne
  sont pas fusionnés en release** → un APK/AAB **release** n'aurait eu **aucun
  accès réseau** (API distante + `url_launcher`). **➡️ Corrigé** : ajout de
  `<uses-permission android:name="android.permission.INTERNET"/>` au manifest main.
- **Permissions** : `INTERNET` uniquement (nécessaire et suffisante). Aucune
  permission dangereuse/inutile (pas de localisation, caméra, stockage, contacts).
- **`url_launcher`** : ouvre des URL **web** (`http/https`) via `launchUrl`. Les
  intents web sont **exemptés** de la visibilité de paquets Android 11+ → aucun
  bloc `<queries>` nécessaire (le code n'utilise pas `canLaunchUrl`).
- **`build.gradle.kts`** : `minSdk`/`targetSdk`/`compileSdk` = valeurs gérées par
  Flutter (`flutter.*`) → ✅ pas de valeurs figées risquées. Java/Kotlin 17. ✅
- **`buildTypes.release`** : signe avec la **clé debug** (TODO template Flutter).
  Acceptable pour tester `--release`, **à remplacer par une vraie signature**
  avant publication (voir §7).
- **`gradle.properties`** : heap réduit `-Xmx1536m` (adapté à la machine ~8 Go).
  ✅ pas de configuration dangereuse.
- **Debug APK** : générable (validé PHASE 73). ✅

## 3. iOS (non buildé — Windows)

- **`Info.plist`** : `CFBundleDisplayName=ColiGo`, orientations standard,
  `LSRequiresIPhoneOS`. **Aucune permission/usage description inutile** (pas de
  `NSCameraUsageDescription`, etc.). ✅
- **`url_launcher`** : URL web → pas de `LSApplicationQueriesSchemes` requis. ✅
- Bundle id `com.coligo.app`. ✅
- Build/signature iOS : **nécessite macOS + Xcode** (hors périmètre Windows).

## 4. Configuration environnement

- **`API_BASE_URL`** : défauts par env (`AppConfig.resolve`) — local
  `http://10.0.2.2:4000/api/v1`, staging/prod `*.coligo.example`. Surchargeable
  `--dart-define=API_BASE_URL=...`.
- **`WEB_BASE_URL`** : local **`http://localhost:3000` sur Flutter Web** vs
  **`http://10.0.2.2:3000` sur Android** (via `kIsWeb`), staging/prod
  `*.coligo.example`. Surchargeable `--dart-define=WEB_BASE_URL=...`.
- **À changer en production** : passer les vrais domaines ColiGo via
  `--dart-define` (API + WEB) au moment du build release ; remplacer les
  placeholders `*.coligo.example` (marqués `TODO(coligo)`).
- **Secrets** : ✅ **aucune clé secrète embarquée** (scan `lib/` : uniquement un
  token lu depuis le secure storage, jamais hardcodé). Les clés Stripe/API
  restent côté backend.

## 5. Dépendances

`pubspec.yaml` / `pubspec.lock` présents et **suivis**. Toutes les dépendances
sont **réellement utilisées** :

| Dépendance | Usage |
|---|---|
| `go_router` | routage (20 fichiers) |
| `flutter_riverpod` | état (27) |
| `dio` | client HTTP (api_client) |
| `flutter_secure_storage` | token (secure_storage) |
| `intl` | formatage dates/montants |
| `lucide_icons_flutter` | icônes (30) |
| `url_launcher` | ouverture web KYC (kyc_screen) |

Aucune dépendance inutile. `url_launcher` correctement intégré (Android/iOS
plugins résolus au `pub get`).

## 6. APK / build

- **Debug APK** : générable et généré (PHASE 73), ~153 Mio.
- **Release signé** : **non réalisé** — nécessite une vraie signature (voir §7).
  Ne pas signer avec la clé debug pour une publication.

## 7. Ce qui reste avant Play Store / App Store

- [ ] **Icône officielle** ColiGo (Android `mipmap-*` + iOS `AppIcon.appiconset`
  sont encore les icônes **par défaut Flutter**). Recommandé : `flutter_launcher_icons`.
- [ ] **Splash screen** officiel (défaut blanc). Recommandé : `flutter_native_splash`.
- [ ] **Version** à incrémenter (`versionName`/`versionCode` / build number).
- [ ] **Signature Android** : keystore + `key.properties` + `signingConfig`
  release (remplacer la clé debug).
- [ ] **Politique de confidentialité** + **CGU** hébergées (URL publiques).
- [ ] **Captures d'écran** store (téléphone/tablette).
- [ ] **Compte développeur** Google Play + Apple Developer.
- [ ] **iOS/macOS/Xcode** : build, signature, provisioning, TestFlight.
- [ ] **`--dart-define`** de production (API_BASE_URL / WEB_BASE_URL réels).

## Corrections effectuées cette phase

1. `android/app/src/main/AndroidManifest.xml` — ajout permission **INTERNET**
   (indispensable en release).
2. `test/detail_screens_test.dart` — fiabilisation d'un test **flaky** : nom de
   canal `flutter_secure_storage` corrigé (`plugins.it_nomads.com/...`) + attente
   de la restauration de session avant `dispose` (supprime une
   `MissingPluginException` non déterministe en suite complète).

## Qualité

| Contrôle | Résultat |
|---|---|
| `flutter pub get` | ✅ OK |
| `flutter analyze` | ✅ 0 erreur / 0 warning |
| `flutter test` | ✅ 39/39 (stable sur 2 runs) |

**Aucun commit effectué.**
