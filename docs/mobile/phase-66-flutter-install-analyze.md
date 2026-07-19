# ColiGo — PHASE 66 : génération Android/iOS + pub get + analyze + test + build

**Date :** 2026-07-19
**Statut :** ✅ **VALIDÉE (PHASE 66-RETRY)** — Flutter installé, plateformes
générées, `pub get` OK, `analyze` **0 erreur**, `test` **vert**.
**Build APK debug :** ⚠️ **non abouti — bloqué par la mémoire de la machine**
(daemon Gradle en `OutOfMemoryError`), **pas par le code**. Détail en §7.

> Historique : la première tentative de PHASE 66 était bloquée (Flutter non
> installé). Ce document remplace ce rapport après relance avec l'environnement
> Flutter/Android prêt.

---

## 1. Objectif

Reprendre la PHASE 66 avec l'environnement prêt : générer `android/` et `ios/`,
préserver le scaffold PHASE 65, `flutter pub get`, `flutter analyze` (0 erreur),
`flutter test`, tenter `flutter build apk --debug`, documenter la limite iOS sur
Windows. **Sans** développer les écrans MVP ni le paiement mobile réel.

## 2. Environnement constaté

| Élément | État |
|---|---|
| OS | Windows 11 Pro (26200) |
| **Flutter** | ✅ 3.44.6 (channel stable) |
| **Dart** | ✅ 3.12.2 |
| **Android toolchain** | ✅ Android SDK 36.0.0, licences acceptées |
| Chrome / web | ✅ dispo |
| **Visual Studio (desktop Windows)** | ⚠️ composants C++ manquants — **non bloquant pour le mobile** (ColiGo = Android/iOS) |
| Appareils | ✅ 3 disponibles (dont web + Windows) |
| Scaffold PHASE 65 | ✅ intact (32 fichiers `.dart`, `main.dart` préservé) |

## 3. Résultats des étapes (honnêtes)

| Étape | Commande | Résultat |
|---|---|---|
| Working tree initial | `git status` | ✅ clean |
| Flutter | `flutter --version` | ✅ 3.44.6 |
| Dart | `dart --version` | ✅ 3.12.2 |
| `android/` généré | `flutter create --platforms=android,ios --org com.coligo --project-name coligo_mobile .` | ✅ créé |
| `ios/` généré | idem | ✅ créé |
| Scaffold préservé | `git status` (fichiers suivis) | ✅ aucun fichier PHASE 65 écrasé |
| `pub get` | `flutter pub get` | ✅ OK (après correctifs, §4) |
| **`analyze`** | `flutter analyze` | ✅ **No issues found (0 erreur, 0 warning)** |
| `test` | `flutter test` | ✅ **All tests passed** (1 smoke test) |
| build APK debug | `flutter build apk --debug` | ⚠️ **échec OOM du daemon Gradle** (mémoire hôte, pas le code) — §7 |
| iOS | — | ⛔ **impossible sur Windows** (macOS + Xcode requis) — §8 |

## 4. Corrections appliquées (dans le périmètre `apps/mobile/**`)

1. **`intl` incompatible** — `pubspec.yaml` : `intl: ^0.19.0` → **`^0.20.2`**.
   `flutter_localizations` (SDK) épingle `intl 0.20.2` ; l'ancienne contrainte
   faisait échouer la résolution.

2. **Package d'icônes obsolète → incompatible** — `lucide_icons: ^0.257.0` →
   **`lucide_icons_flutter: ^3.1.15`**. `lucide_icons` (non maintenu) étend
   `IconData`, devenue **classe `final`** en Flutter 3.44 → **erreur de
   compilation** (`flutter test`/`build`). Le package maintenu expose la **même
   API** `LucideIcons.<nom>` : seul le **chemin d'import** a changé dans les
   17 fichiers concernés. Les 15 icônes utilisées (bell, calendar, chevronRight,
   edit, home, lifeBuoy, logOut, messageSquare, navigation, package, scale,
   shieldCheck, user, userPlus, wallet) existent toutes dans la nouvelle version.

3. **Icône `LucideIcons.route` inexistante** — remplacée par
   **`LucideIcons.navigation`** (sémantique « trajets/itinéraire ») dans
   `main_shell.dart`, `home_screen.dart`, `marketplace_screens.dart`,
   `create_trip_screen.dart`, `trips_screen.dart`.

4. **`CardTheme` → `CardThemeData`** (`theme.dart`) — l'API `ThemeData.cardTheme`
   attend désormais `CardThemeData` (Flutter ≥ 3.27).

5. **`Color.withOpacity` déprécié** (`theme.dart`) — remplacé par
   `.withValues(alpha: …)` (évite la perte de précision, plus de warning).

6. **Test par défaut cassé** — `test/widget_test.dart` généré par `flutter create`
   référençait `MyApp` (compteur) inexistant. Réécrit en **smoke test** :
   monte `ColiGoApp` dans un `ProviderScope`, **mocke le canal
   `flutter_secure_storage`** (aucun token → session « non authentifiée »), et
   vérifie qu'un `MaterialApp` se construit sans exception. `pumpAndSettle`
   volontairement évité (le splash affiche un indicateur animé en continu).

7. **Heap Gradle** — `android/gradle.properties` : le template Flutter impose
   `-Xmx8G`, qui **dépasse la RAM physique** de la machine (~8 Go) et fait
   **planter le daemon Gradle** (OOM). Réduit à **`-Xmx1536m`** (largement
   suffisant pour cette petite app). Voir §7.

## 5. Configuration Android/iOS appliquée

| Élément | Valeur |
|---|---|
| Android `applicationId` | **`com.coligo.app`** (`android/app/build.gradle.kts`) |
| Android `namespace` | **`com.coligo.app`** + `MainActivity.kt` déplacée dans `com/coligo/app/` (cohérence avec `.MainActivity` du manifest) |
| Android `android:label` | **ColiGo** |
| iOS `PRODUCT_BUNDLE_IDENTIFIER` | **`com.coligo.app`** (+ `.RunnerTests`) |
| iOS `CFBundleDisplayName` | **ColiGo** |
| `minSdk` / target iOS | défauts Flutter (non modifiés) |

## 6. Génération des plateformes — préservation du scaffold

`flutter create … .` a créé **uniquement** de nouveaux dossiers/fichiers
(`android/`, `ios/`, `test/`, `.metadata`) et **n'a écrasé aucun fichier suivi**
de la PHASE 65 (`git status` : aucun `lib/**` en « modifié » du fait de
`flutter create` ; `main.dart`, `pubspec.yaml`, `analysis_options.yaml`,
`README.md` intacts). Les modifications `lib/**` visibles ensuite proviennent
**exclusivement** des correctifs §4 (imports d'icônes, thème).

## 7. Build APK debug — blocage mémoire (pas un défaut de code)

Trois tentatives de `flutter build apk --debug`, chacune terminée par un crash
JVM avec **`hs_err_pid*.log` : « There is insufficient memory for the Java
Runtime Environment to continue » / `Out of Memory Error`**.

- Machine : **~8 Go de RAM totale**, **~0,4 à 1,5 Go libres** au moment des builds.
- Tentative 1 (`-Xmx8G`, défaut template) : daemon Gradle crash immédiat (ne peut
  pas réserver 8 Go).
- Tentative 2 (`-Xmx2G`) : daemon démarre, puis crash de l'étape Dart
  (`compileFlutterBuildDebug`, `0xC0000409`).
- Tentative 3 (`-Xmx1G`, mémoire préalablement libérée) : progresse jusqu'à la
  **compilation Java**, puis nouveau crash OOM du daemon.

**Diagnostic :** la chaîne Gradle + AOT Dart + Kotlin/Java dépasse la mémoire
libre de l'hôte. Le code Flutter est sain (`analyze` = 0 erreur, `test` = vert,
les 3 tentatives échouent **de plus en plus tard** au fil de la libération de
RAM). Ce n'est **pas** un problème de scaffold.

**Résolution (à la charge de l'exploitant, hors code) :**
- Fermer les autres applications avant le build (libérer la RAM), et/ou
- augmenter la RAM / le fichier d'échange (swap) Windows, puis relancer :
  ```powershell
  cd apps/mobile
  flutter build apk --debug
  ```
`gradle.properties` est déjà réglé à `-Xmx1536m` (au lieu de `-Xmx8G`) pour
donner le maximum de chances sur une machine contrainte.

## 8. iOS

- **Non buildé** : impossible sur Windows (nécessite **macOS + Xcode** : CocoaPods,
  signature, simulateur).
- `ios/` **est bien généré** et versionné.
- Le code Dart reste **100 % multiplateforme** (aucun code Android-only ; le
  stockage sécurisé cible Keychain iOS / Keystore Android). **La compatibilité
  iOS est préservée.**

## 9. Tests

- Aucun test métier créé (hors périmètre : ne pas développer l'app).
- Le widget test par défaut a été **adapté** en un smoke test minimal et robuste
  (§4.6) : `flutter test` → **All tests passed**.

## 10. Limites restantes

- **Build APK debug non abouti sur cette machine** (mémoire) — reproductible dès
  que plus de RAM est disponible (§7).
- **iOS** non buildable sur Windows (macOS + Xcode) — §8.
- Warning `flutter doctor` sur Visual Studio desktop : **non bloquant** pour le
  mobile.

## 11. Prochaines étapes

1. Rejouer `flutter build apk --debug` sur une machine/mémoire moins contrainte,
   puis premier `flutter run` sur émulateur Android
   (`--dart-define=API_BASE_URL=http://10.0.2.2:4000/api/v1`).
2. iOS : `flutter build ios` / run sur **macOS + Xcode**.
3. PHASE 67+ : implémentation des écrans prioritaires sur le contrat API
   ([`mobile-api-contract.md`](./mobile-api-contract.md)).

## 12. Statut

✅ **PHASE 66-RETRY VALIDÉE** côté code : plateformes générées, scaffold
préservé, `pub get` OK, **`analyze` 0 erreur**, **`test` vert**, identifiants
`com.coligo.app` / affichage « ColiGo » en place, iOS généré et compatible.
⚠️ Seul le **build APK debug** reste à finaliser sur une machine disposant de
plus de mémoire (blocage environnement, non-code).
