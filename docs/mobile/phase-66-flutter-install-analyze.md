# ColiGo — PHASE 66 : installation Flutter + génération Android/iOS + analyze

**Date :** 2026-07-19
**Statut :** ⛔ **BLOQUÉE — Flutter n'est pas installé sur la machine.**
**Aucun code du scaffold modifié** (conforme au « Cas B » : ne pas toucher au code
tant que Flutter n'est pas disponible, ne pas inventer de résultat de compilation).

---

## 1. Objectif

Valider techniquement le scaffold Flutter de la PHASE 65 : générer `android/` et
`ios/`, `flutter pub get`, `flutter analyze`, corriger les erreurs, préparer un
premier run Android.

## 2. Environnement constaté

| Élément | État |
|---|---|
| OS | Windows 11 |
| **Flutter** | ❌ **absent** (aucun `flutter` dans le PATH, aucun `flutter.bat` trouvé, `FLUTTER_ROOT` vide) |
| **Dart** (standalone) | ❌ absent (fourni avec Flutter) |
| **Android SDK** | ❌ absent (`ANDROID_HOME` / `ANDROID_SDK_ROOT` vides, pas de SDK par défaut) |
| Scaffold PHASE 65 | ✅ intact (32 fichiers `.dart` : app/core/features/shared, `pubspec.yaml`, `main.dart`, README) |
| `android/` et `ios/` | ❌ pas encore générés (nécessitent `flutter create`) |

## 3. Résultats des étapes (honnêtes)

| Étape | Commande | Résultat |
|---|---|---|
| Flutter installé | `flutter --version` | ❌ non installé |
| Dart installé | `dart --version` | ❌ non installé |
| `android/` généré | `flutter create --platforms=android,ios …` | ⛔ non exécuté (Flutter absent) |
| `ios/` généré | idem | ⛔ non exécuté |
| `pub get` | `flutter pub get` | ⛔ non exécuté |
| **`analyze`** | `flutter analyze` | ⛔ **non exécuté — aucun résultat de compilation revendiqué** |
| `test` | `flutter test` | ⛔ non exécuté |
| build APK debug | `flutter build apk --debug` | ⛔ non exécuté (Flutter + Android SDK absents) |
| iOS | — | ⛔ impossible sur Windows (macOS + Xcode requis) |

> ⚠️ **Rien n'a été compilé.** Le scaffold reste « écrit à la main » et devra être
> validé par `flutter analyze` une fois Flutter installé (PHASE 66 à relancer).

## 4. Corrections appliquées

**Aucune.** Le code du scaffold n'a **pas** été modifié (impossible de compiler
pour valider une correction ; le « Cas B » interdit de toucher au code à l'aveugle).

## 5. Installation requise (Windows) — à faire par le fondateur

### 5.1 Flutter SDK
1. Télécharger le zip stable : https://docs.flutter.dev/get-started/install/windows
2. Extraire dans un chemin **sans espace ni droits admin**, ex. `C:\src\flutter`
   (éviter `C:\Program Files`).
3. Ajouter `C:\src\flutter\bin` au **PATH** utilisateur.
4. **Fermer puis rouvrir PowerShell** (indispensable pour recharger le PATH).
5. Vérifier :
   ```powershell
   flutter --version
   dart --version
   flutter doctor
   ```

### 5.2 Android (pour builder/tester sur Android)
1. Installer **Android Studio** (inclut le SDK + un émulateur).
2. Ouvrir Android Studio → SDK Manager : installer un **Android SDK Platform**
   récent + **Android SDK Command-line Tools**.
3. Accepter les licences :
   ```powershell
   flutter doctor --android-licenses
   ```
4. Créer un **émulateur** (AVD) ou brancher un appareil (débogage USB activé).

### 5.3 iOS
- **Impossible sur Windows.** Nécessite **macOS + Xcode** (CocoaPods, signature,
  simulateur). L'architecture reste 100 % compatible iOS (aucun code Android-only).

## 6. Procédure à exécuter APRÈS installation (relance de PHASE 66)

```powershell
cd apps/mobile

# 1) Générer android/ et ios/ SANS écraser lib/ ni pubspec :
flutter create --platforms=android,ios --org com.coligo --project-name coligo_mobile .

# 2) Récupérer les dépendances :
flutter pub get

# 3) Analyser (objectif : 0 erreur) :
flutter analyze

# 4) Tests (aucun test métier pour l'instant ; adapter/supprimer le widget test
#    par défaut généré par flutter create s'il ne compile pas) :
flutter test

# 5) Build Android debug :
flutter build apk --debug

# 6) Premier run (émulateur Android → 10.0.2.2 pour joindre le backend local) :
flutter run --dart-define=APP_ENV=local \
  --dart-define=API_BASE_URL=http://10.0.2.2:4000/api/v1
```

> **Point de vigilance** `flutter create` : il peut vouloir (re)créer
> `lib/main.dart`, `pubspec.yaml`, `analysis_options.yaml`, `.gitignore`,
> `README.md`. **Vérifier le `git diff`** après la commande et **restaurer** les
> versions PHASE 65 si écrasées :
> ```powershell
> git checkout -- apps/mobile/lib/main.dart apps/mobile/pubspec.yaml \
>   apps/mobile/analysis_options.yaml apps/mobile/README.md
> ```
> (Ne garder de `flutter create` que `android/` et `ios/`.)

## 7. Ajustements probables au premier `analyze` (à surveiller)

Le scaffold suit les APIs standard mais n'a pas pu être compilé ici. Points à
vérifier selon la version exacte du SDK :
- **`CardTheme`** (`theme.dart`) : déprécié au profit de `CardThemeData` en
  Flutter ≥ 3.27 → remplacer si l'analyzer le signale en erreur.
- **Noms d'icônes `lucide_icons`** : confirmer que chaque `LucideIcons.<nom>`
  utilisé existe dans la version 0.257.0 (sinon remplacer par un équivalent).
- **`WidgetStateProperty`** (`theme.dart`) : requiert Flutter ≥ 3.22 (garanti par
  `sdk: '>=3.4.0'`).
- Imports inutilisés éventuels (warnings, non bloquants).

Ces ajustements sont **mineurs et attendus** pour un scaffold non compilé.

## 8. Configuration Android/iOS (rappel PHASE 65)

| Élément | Valeur cible |
|---|---|
| Android `applicationId` | `com.coligo.app` |
| iOS `PRODUCT_BUNDLE_IDENTIFIER` | `com.coligo.app` |
| Nom affiché | ColiGo |
| Android `minSdk` | 21+ (défaut Flutter raisonnable) |
| iOS deployment target | 12.0+ (défaut Flutter raisonnable) |

## 9. Limites restantes

- Phase **bloquée** tant que Flutter n'est pas installé.
- Build iOS impossible sur Windows (macOS + Xcode).
- Android SDK aussi à installer pour builder/tester Android.

## 10. Prochaines étapes

1. Installer Flutter (+ Android Studio/SDK) — §5.
2. **Relancer PHASE 66** : `flutter create` → `pub get` → `analyze` (corriger les
   ajustements §7) → `test` → `build apk --debug` → premier `run` Android.
3. Puis PHASE 67+ : implémentation des écrans prioritaires sur le contrat API.

## 11. Statut

⛔ **PHASE 66 BLOQUÉE** — Flutter non installé. Scaffold PHASE 65 **intact**,
aucun code modifié, aucun résultat de compilation revendiqué. À relancer après
installation de Flutter + Android SDK.
