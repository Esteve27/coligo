# PHASE 76 — Branding natif ColiGo (icône + splash + identité release)

**Date :** 2026-07-21 · **Base :** commit `db85071`. **Nature :** identité native
(icône de lancement + splash) + config. Aucun backend/web/admin, aucune
route/endpoint/service/provider métier, aucune fonctionnalité. **Rien commité.**

## Assets créés (100 % local, sans ressource externe)

Générés par Pillow via `apps/mobile/assets/branding/generate_branding.py`
(dessin vectoriel d'un colis isométrique + dégradé bleu → cyan ColiGo) :

- `assets/branding/icon.png` — 1024², fond dégradé bleu/cyan + colis **blanc**
  (source icône de lancement).
- `assets/branding/icon_foreground.png` — 1024² transparent, colis blanc plus
  petit (calque **avant** des adaptive icons Android, zone de sécurité ~66 %).
- `assets/branding/splash.png` — 1024² transparent, colis **bleu** (logo splash,
  lisible sur fond clair).

Régénération : `python apps/mobile/assets/branding/generate_branding.py`.

Ces PNG sont des **sources de génération** : ils ne sont **pas** déclarés dans
`flutter: assets:` (non embarqués au runtime) ; seuls les fichiers natifs générés
sont utilisés par l'app.

## Dépendances ajoutées (dev-only, justifiées)

| Package | Rôle | Justification |
|---|---|---|
| `flutter_launcher_icons: ^0.14.4` | icônes de lancement | seule voie standard/maintenue pour générer **toutes** les densités Android (+ adaptive) et l'AppIcon iOS depuis un PNG |
| `flutter_native_splash: ^2.4.6` | splash natif | génère le splash Android (dont **Android 12+**, API `windowSplashScreen`) et iOS |

Toutes deux en `dev_dependencies` → **jamais embarquées** dans l'app. Aucune
dépendance runtime ajoutée. `pubspec.yaml` + `pubspec.lock` mis à jour ;
`flutter pub get` OK.

## Configuration Android

- **`applicationId`** : `com.coligo.app` ✅ · **label** : `ColiGo` ✅ ·
  permission **`INTERNET`** (PHASE 75) **conservée** ✅.
- Icônes régénérées : `mipmap-{m,h,xh,xxh,xxxh}dpi/ic_launcher.png` +
  **adaptive** `mipmap-anydpi-v26/` (foreground colis + background `#0B63D6`),
  `values/colors.xml`.
- Splash : `drawable*/launch_background.xml`, `values/styles.xml` +
  `values-night/styles.xml`, et **Android 12+** `values-v31/` +
  `values-night-v31/` (fond `#EFF5FD`, logo colis centré).
- Manifest **non cassé** (build APK debug réussi).

## Configuration iOS (préparée, non buildée)

- **`CFBundleDisplayName`** : `ColiGo` ✅ · bundle id `com.coligo.app` ✅.
- `AppIcon.appiconset` régénéré (toutes tailles iPhone/iPad + 1024).
- `LaunchScreen.storyboard` + `LaunchImage.imageset` + `LaunchBackground.imageset`
  générés ; `Info.plist` mis à jour par le splash (barre de statut).
- **À valider sur macOS + Xcode** : ouverture du `Runner.xcworkspace`, signing /
  provisioning, rendu réel de l'icône (coins arrondis iOS) et du splash, build
  device/TestFlight. **Non buildé sur Windows** (conforme à la consigne).

## Tests & build

| Commande | Résultat |
|---|---|
| `flutter pub get` | ✅ OK |
| `flutter analyze` | ✅ 0 erreur / 0 warning |
| `flutter test` | ✅ 39/39 |
| `flutter build apk --debug` (+ dart-define locaux) | ✅ OK |

Build utilisé :
```
flutter build apk --debug \
  --dart-define=API_BASE_URL=http://10.0.2.2:4000/api/v1 \
  --dart-define=WEB_BASE_URL=http://10.0.2.2:3000
```
APK générée : `apps/mobile/build/app/outputs/flutter-apk/app-debug.apk` (~176 Mio).

## Limites restantes

- Branding **provisoire** (colis géométrique) — à remplacer par le logo ColiGo
  définitif (mêmes chemins sources, puis relancer les deux générateurs).
- iOS : rendu/splash à **valider visuellement sur macOS/Xcode**.
- Release store : signature Android (keystore), version bump, politique de
  confidentialité + CGU, captures d'écran, comptes développeur (voir
  [`phase-75`](./phase-75-preprod-audit.md) §7).

**Aucun commit effectué.**
