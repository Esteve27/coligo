# PHASE 77 — Préparation release Android/iOS (sans publication)

**Date :** 2026-07-21 · **Base :** commit `550a32b`. **Nature :** audit + doc
release **uniquement**. Aucun code/config applicatif modifié, aucun secret créé,
aucune publication. **Rien commité.**

> Working tree **clean** au démarrage (vérifié). `flutter pub get` / `analyze` /
> `test` (39/39) OK.

---

## 1. Identité de l'application

| Champ | Valeur | Verdict |
|---|---|---|
| `pubspec.name` | `coligo_mobile` | ✅ |
| `pubspec.description` | « ColiGo mobile app (Android + iOS) — single-account model. » | ✅ |
| **Version actuelle** | `0.1.0+1` (versionName **0.1.0**, versionCode **1**) | ⚠️ pré-release |
| **applicationId** Android | `com.coligo.app` | ✅ |
| `namespace` Android | `com.coligo.app` | ✅ |
| **Bundle id** iOS | `com.coligo.app` | ✅ |
| Nom affiché Android | `ColiGo` (`android:label`) | ✅ |
| Nom affiché iOS | `ColiGo` (`CFBundleDisplayName`) | ✅ |

**Version cible proposée** (à décider, **non appliquée**) : première soumission
store → `1.0.0+1`. Ne changer que lorsque la décision de publication est prise
(incrémenter `versionCode`/build number à chaque upload store).

---

## 2. Configuration Flutter

- `pubspec.lock` **présent et suivi** (versions verrouillées → builds
  reproductibles). ✅
- **Dépendances runtime** (toutes utilisées) : `go_router`, `flutter_riverpod`,
  `dio`, `flutter_secure_storage`, `intl`, `lucide_icons_flutter`, `url_launcher`.
- **Dev-only** : `flutter_lints`, `flutter_launcher_icons`, `flutter_native_splash`
  (génération d'assets natifs, jamais embarquées).
- `flutter: assets:` — aucun asset runtime déclaré (les PNG de
  `assets/branding/` sont des **sources de génération**, pas des assets embarqués).
- Aucun secret dans le code (scan `lib/` : token lu depuis le secure storage,
  jamais hardcodé).

---

## 3. Android — release readiness

| Élément | État |
|---|---|
| `applicationId` | `com.coligo.app` ✅ |
| `minSdk` / `targetSdk` / `compileSdk` | **gérés par Flutter** (`flutter.minSdkVersion` / `targetSdkVersion` / `compileSdkVersion`, défauts du SDK Flutter 3.44.6) ✅ |
| `versionCode` / `versionName` | issus de Flutter (`flutter.versionCode` / `versionName` ← `pubspec.version`) ✅ |
| Permission `INTERNET` (manifest main) | **présente** (PHASE 75) ✅ |
| Permissions dangereuses | **aucune** (INTERNET seule) ✅ |
| Label | `ColiGo` ✅ |
| Icône de lancement | générée PHASE 76 (legacy `mipmap-*` + **adaptive** `mipmap-anydpi-v26`, fond `#0B63D6`) ✅ |
| Splash | généré PHASE 76 (`launch_background.xml`, `values/styles.xml`, **Android 12+** `values-v31/`, fond `#EFF5FD`) ✅ |
| **Signature release** | ❌ **utilise encore la clé debug** (`signingConfig = signingConfigs.getByName("debug")`) → **NON publiable** |

### Signature release — à préparer **hors repo** (aucune clé créée ici)

> ⚠️ Ne **jamais** committer keystore, mots de passe ou `key.properties`.
> `android/key.properties` est déjà couvert par `.gitignore`.

**Étape 1 — créer la keystore (hors du repo, ex. `~/keys/`) :**
```bash
keytool -genkey -v -keystore /chemin/hors-repo/coligo-upload.jks \
  -keyalg RSA -keysize 2048 -validity 10000 -alias coligo-upload
```
**Étape 2 — `apps/mobile/android/key.properties`** (local, **gitignoré**) :
```properties
storeFile=/chemin/hors-repo/coligo-upload.jks
storePassword=********
keyAlias=coligo-upload
keyPassword=********
```
**Étape 3 — brancher la signature dans `android/app/build.gradle.kts`**
(snippet **à ajouter lors de la phase signature**, non appliqué ici pour ne pas
casser le build sans keystore) :
```kotlin
import java.util.Properties
import java.io.FileInputStream

val keystoreProperties = Properties().apply {
    val f = rootProject.file("key.properties")
    if (f.exists()) load(FileInputStream(f))
}

android {
    signingConfigs {
        create("release") {
            if (keystoreProperties.isNotEmpty()) {
                storeFile = file(keystoreProperties["storeFile"] as String)
                storePassword = keystoreProperties["storePassword"] as String
                keyAlias = keystoreProperties["keyAlias"] as String
                keyPassword = keystoreProperties["keyPassword"] as String
            }
        }
    }
    buildTypes {
        release {
            signingConfig = if (keystoreProperties.isNotEmpty())
                signingConfigs.getByName("release")
            else signingConfigs.getByName("debug") // fallback dev uniquement
        }
    }
}
```
Recommandé : activer **Play App Signing** (Google gère la clé de signature ;
vous fournissez une clé d'*upload*).

---

## 4. iOS — release readiness (préparé, non buildable sur Windows)

| Élément | État |
|---|---|
| Bundle id | `com.coligo.app` ✅ |
| Display name | `ColiGo` ✅ |
| `Info.plist` | sain ; **aucune `*UsageDescription`** (pas de permission caméra/loc/…) ✅ |
| AppIcon | `AppIcon.appiconset` complet (PHASE 76) ✅ |
| LaunchScreen / splash | `LaunchScreen.storyboard` + `LaunchImage`/`LaunchBackground` (PHASE 76) ✅ |
| Build iOS | ❌ **impossible sur Windows** (nécessite macOS + Xcode) |

### À réaliser sur macOS / Xcode / TestFlight
1. `flutter pub get` puis ouvrir `ios/Runner.xcworkspace`.
2. Signing & Capabilities : équipe Apple Developer, provisioning `com.coligo.app`.
3. Vérifier rendu **icône** (coins arrondis iOS) et **splash** sur device.
4. Incrémenter build number, `flutter build ipa --release --dart-define=...`.
5. Upload via Xcode Organizer / Transporter → **TestFlight**, puis App Store.

---

## 5. Configuration d'environnement release

Résolution dans `lib/core/config/app_config.dart` (`AppConfig.resolve`),
surchargée par `--dart-define` :

| Variable | Local (défaut) | Web (Chrome) | Prod |
|---|---|---|---|
| `API_BASE_URL` | `http://10.0.2.2:4000/api/v1` | idem (dart-define) | **à fournir** |
| `WEB_BASE_URL` | `http://10.0.2.2:3000` (Android) | `http://localhost:3000` (via `kIsWeb`) | **à fournir** |

> ⚠️ Les valeurs par défaut staging/prod du code sont des **placeholders**
> `*.coligo.example` marqués `TODO(coligo)` — **NON utilisables en production**.
> Le domaine officiel ColiGo n'étant **pas confirmé**, ne rien remplacer.

**En production, passer explicitement (une fois le domaine officiel connu) :**
```
--dart-define=API_BASE_URL=https://api.<domaine-officiel-coligo>/api/v1
--dart-define=WEB_BASE_URL=https://<domaine-officiel-coligo>
```

---

## 6. Commandes de build

**Debug (validé, Android émulateur) :**
```
flutter build apk --debug \
  --dart-define=API_BASE_URL=http://10.0.2.2:4000/api/v1 \
  --dart-define=WEB_BASE_URL=http://10.0.2.2:3000
```
APK : `apps/mobile/build/app/outputs/flutter-apk/app-debug.apk`.

**Release APK** (⚠️ signé debug tant que la keystore n'est pas branchée →
**test uniquement**, pas de publication) :
```
flutter build apk --release \
  --dart-define=API_BASE_URL=https://api.<domaine-officiel>/api/v1 \
  --dart-define=WEB_BASE_URL=https://<domaine-officiel>
```

**App Bundle (format Play Store) :**
```
flutter build appbundle --release \
  --dart-define=API_BASE_URL=https://api.<domaine-officiel>/api/v1 \
  --dart-define=WEB_BASE_URL=https://<domaine-officiel>
```
→ `apps/mobile/build/app/outputs/bundle/release/app-release.aab`.
**Pour Play Store, l'AAB doit être signé avec la vraie keystore** (§3).

**iOS (macOS uniquement) :** `flutter build ipa --release --dart-define=...`.

---

## 7. Checklist Play Store

- [ ] Keystore d'upload créée **hors repo** + `key.properties` local (§3)
- [ ] `signingConfig` release branché sur la keystore
- [ ] Play App Signing activé
- [ ] Version `1.0.0` (+ `versionCode` incrémenté)
- [ ] `--dart-define` de production (domaine officiel)
- [ ] AAB release signé généré et testé
- [ ] Icône/splash définitifs (branding actuel = provisoire)
- [ ] Fiche Play : titre, description, catégorie
- [ ] Captures d'écran (téléphone + tablette)
- [ ] Politique de confidentialité (URL publique)
- [ ] Déclaration « Sécurité des données » (Data Safety)
- [ ] Compte Google Play Console

## 8. Checklist App Store

- [ ] Compte Apple Developer + certificats/provisioning
- [ ] Build IPA release signé (macOS/Xcode)
- [ ] Icône iOS validée (rendu device), splash validé
- [ ] Version `1.0.0` + build number
- [ ] Fiche App Store : nom, sous-titre, description, mots-clés
- [ ] Captures d'écran (tailles iPhone requises)
- [ ] Politique de confidentialité + « App Privacy » (nutrition label)
- [ ] TestFlight (test interne) avant soumission

---

## 9. Risques / limites restants

- **Signature Android = debug** → bloquant publication (préparé, non branché).
- **Domaine officiel inconnu** → API/WEB prod non renseignables (placeholders
  `*.coligo.example` interdits en prod).
- **Branding provisoire** (colis géométrique) → à remplacer par le logo définitif.
- **iOS non buildé** (Windows) → tout le pipeline iOS reste à valider sur macOS.
- **RAM machine** : builds Gradle limités à `-Xmx1536m` (OK debug ; surveiller AAB
  release).
- Icône/splash **non validés visuellement sur device réel**.

## 10. Prochaines phases recommandées

1. **Phase signature Android** : keystore hors repo + branchement gradle + AAB
   release signé de test.
2. **Phase domaine/env prod** : renseigner les vrais domaines, retirer les
   placeholders `coligo.example`.
3. **Phase branding définitif** : logo ColiGo officiel (régénérer icônes/splash).
4. **Phase iOS (macOS)** : build IPA, signing, TestFlight.
5. **Phase store assets** : captures, fiches, politique de confidentialité, CGU.

---

## Qualité (cette phase)

| Contrôle | Résultat |
|---|---|
| `flutter pub get` | ✅ OK |
| `flutter analyze` | ✅ 0 erreur / 0 warning |
| `flutter test` | ✅ 39/39 |

**Aucune modification de code/config applicatif. Aucun secret. Aucun commit.**
