# ColiGo — PHASE 65 : architecture Flutter Android + iOS

**Date :** 2026-07-19
**Nature :** architecture / scaffold Flutter (Android **et** iOS). **Pas de
développement complet des écrans, pas de paiement mobile, aucun backend
modifié.**

> Flutter **n'est pas installé** sur la machine de dev (Windows) : les commandes
> `flutter` (pub get / analyze / build) n'ont pas pu être exécutées ici et sont
> **documentées**. Le scaffold est écrit à la main, prêt pour `flutter pub get`.

---

## 1. Objectif

Poser une base Flutter **saine, lisible, Android + iOS**, alignée sur le web
validé et le modèle **compte unique**, avant de développer les écrans.

## 2. État mobile existant (avant)

`apps/mobile` = stub minimal : `pubspec.yaml` (1 dépendance), `lib/main.dart`
(112 lignes, écrans statiques mono-fichier, concepts obsolètes « Stripe Connect /
Onboarding »), `README.md` (3 lignes). **Pas de `android/` ni `ios/`.** Palette de
couleurs déjà proche du web.

## 3. Architecture cible (mise en place)

```
apps/mobile/lib/
  main.dart                    # ProviderScope + ColiGoApp
  app/
    coligo_app.dart            # MaterialApp.router (thème + i18n FR/EN)
    router.dart                # go_router + garde d'auth + splash
    main_shell.dart            # navigation basse (5 onglets, identique pour tous)
    theme.dart                 # thème ColiGo (bleu/cyan, cartes premium)
    providers.dart             # Riverpod : config, storage, apiClient, session, locale
  core/
    config/app_config.dart     # baseUrl configurable (dart-define, /api/v1)
    network/api_client.dart    # Dio + interceptor Authorization + erreurs propres
    network/api_exception.dart # ApiException (message propre, jamais de brut)
    storage/secure_storage.dart# Keychain (iOS) / Keystore (Android)
  features/
    auth/    (auth_service, session_controller, login_screen, register_screen)
    home/    (home_screen — 4 actions)
    account/ (account_screen, edit_account_screen)
    parcels/ (parcels_screen, create_parcel_screen)
    trips/   (trips_screen, create_trip_screen)
    bookings/ wallet/ messages/ notifications/ kyc/ support/ legal/
    marketplace/ (travelers_screen, senders_screen)
  shared/
    i18n/app_strings.dart      # FR/EN léger (migration future : gen-l10n .arb)
    models/auth_user.dart      # compte unique (role = admin vs user)
    widgets/placeholder_screen.dart
```

**32 fichiers Dart.** Les écrans non prioritaires sont des placeholders premium
(cohérents avec le thème) référençant leur page web.

## 4. Navigation mobile (officielle — compte unique)

**Navigation basse (identique pour tous, aucune branche de rôle) :**
Accueil · Mes colis · Mes trajets · Messages · Compte.

**Depuis Accueil :** Trouver des voyageurs · Trouver des expéditeurs · Envoyer un
colis · Publier un trajet.

**Depuis Compte :** Modifier mes informations · Vérifier mon identité ·
Portefeuille · Mes réservations · Notifications · Support · Cadre légal ·
Se déconnecter.

**Interdit :** deux espaces, « espace voyageur », « espace expéditeur »,
tout blocage UI selon sender/traveler.

## 5. Thème visuel

`ColiGoTheme` aligné sur le web : primaire `#0B6EE8`, secondaire (cyan) `#06B6D4`,
fond `#F3F8FF`, cartes blanches `radius 22`, bordure `#D2E4FA`, ombre douce,
boutons pilule (`radius 999`), Material 3 (s'adapte Android/iOS). Typo `Inter`
(police à embarquer via `pubspec` `fonts:` plus tard, sinon fallback système).

## 6. API client

`ApiClient` (Dio) : `baseUrl = AppConfig.apiBaseUrl` (inclut `/api/v1`),
interceptor `Authorization: Bearer <token>` lu du stockage sécurisé, timeouts
(15 s / 20 s), normalisation des erreurs en `ApiException` (message propre —
cohérent avec le masquage Stripe serveur PHASE 62, **jamais** de payload brut).

**Endpoints prévus (squelette) :** `auth/login|register|logout`, `users/me`,
`users/:id` (update profil), `parcels`, `trips`, `bookings`, `payments/me/wallet`,
`payouts`, `messaging`, `notifications`, `kyc`, `support-tickets`, `legal`.
Paiement (Checkout + retour deep link) : **phase ultérieure**.

## 7. Auth & stockage token

- `SecureStorage` (flutter_secure_storage) : **Keychain iOS** /
  **Keystore Android** (chiffré), token **jamais en clair**.
- `AuthService` : login/register (sans `role` — compte unique), `restore()` au
  démarrage (`GET /users/me`), logout (purge locale garantie).
- `SessionController` (Riverpod) : `unknown → authenticated / unauthenticated` ;
  la garde du routeur redirige en conséquence (splash pendant la restauration).
- Refresh token : prévu côté API (opaque) ; à brancher quand l'intercepteur 401
  → refresh sera implémenté (phase ultérieure).

## 8. Compatibilité Android / iOS

| Élément | Décision |
|---|---|
| `android/` et `ios/` | **générés** par `flutter create --platforms=android,ios .` (non commités ; voir README) |
| Application ID Android | `com.coligo.app` |
| Bundle ID iOS | `com.coligo.app` |
| Émulateur Android → backend local | `10.0.2.2` (défaut `AppConfig.local`), pas `localhost` |
| Icônes / splash | à ajouter plus tard (`flutter_launcher_icons` / `flutter_native_splash`) |
| Permissions futures | notifications push, caméra (KYC), stockage — à déclarer dans `AndroidManifest.xml` / `Info.plist` le moment venu |
| Réseau clair (HTTP local) | autoriser cleartext en debug (Android `usesCleartextTraffic` / iOS ATS exception) uniquement en local |

## 9. Contraintes iOS (machine Windows)

- **Le build iOS est impossible sur Windows** : il nécessite **macOS + Xcode**
  (CocoaPods, signature, simulateur/appareil). Ce n'est **pas** un blocage
  d'architecture : le code Flutter reste 100 % compatible iOS.
- Sur Windows : développer + tester sur **Android** ; builder/tester iOS sur un
  Mac (ou CI macOS type Codemagic/GitHub Actions macOS runner).
- Aucune dépendance ni API utilisée n'est Android-only : `go_router`,
  `flutter_riverpod`, `dio`, `flutter_secure_storage`, `intl` sont **multiplateformes**.

## 10. Contrat web → mobile

| Page web (référence) | Écran mobile | Comportement à conserver |
|---|---|---|
| `/` | Accueil | badge « Voyageur - Expéditeur » (relation), 4 actions |
| `/account` | Compte | un seul espace, menu complet |
| `/account/edit` | Modifier mes informations | prénom/nom/tél/pays/ville ; email lecture seule |
| `/kyc` | Vérification identité | vérification **seule**, séparée du profil |
| `/parcels` | Mes colis | accessible à tout compte |
| `/trips` | Mes trajets | accessible à tout compte (KYC pour publier) |
| `/bookings` | Mes réservations | workflow booking → paiement → suivi |
| `/wallet` | Portefeuille | accessible à tout compte (0 si aucun gain) |
| `/messages` | Messages | conversations liées aux réservations |
| `/notifications` | Notifications | — |
| `/support` | Support | menu commun |
| `/legal` | Cadre légal | — |
| `/travelers` | Trouver des voyageurs | relation marketplace |
| `/senders` | Trouver des expéditeurs | relation marketplace |
| `/payments/success|cancel` | Résultat paiement | icône + message rassurant + retour |

**Règles compte unique obligatoires (mobile) :** jamais « compte
voyageur/expéditeur », jamais « Je suis un… », jamais de choix de rôle à
l'inscription, jamais de blocage d'accès par rôle, KYC = garde-fou (pas un type de
compte), séparer édition profil / vérification identité, aucune erreur Stripe
brute.

## 11. Écrans prioritaires (ordre de développement)

1. Auth (login **fonctionnel** livré ; register à compléter).
2. Accueil (livré — 4 actions).
3. Compte + Modifier mes informations (`PATCH /users/:id`).
4. Mes colis / Mes trajets (listes + création).
5. Mes réservations (workflow).
6. Portefeuille · Messages · KYC · Support · Notifications · Legal.
7. Paiement (Checkout + retour deep link) — phase dédiée.

## 12. Dépendances recommandées (pubspec)

| Package | Rôle | Justification |
|---|---|---|
| `go_router` | navigation déclarative + deep links | retours de paiement futurs |
| `flutter_riverpod` | état | testable, sans boilerplate |
| `dio` | HTTP | intercepteurs (auth), timeouts, erreurs |
| `flutter_secure_storage` | token | Keychain / Keystore |
| `intl` + `flutter_localizations` | i18n FR/EN | — |
| `lucide_icons` | icônes | déjà présent |

Volontairement **minimal** : pas de dépendance superflue.

## 13. Créé / modifié

- **Modifiés :** `apps/mobile/pubspec.yaml`, `lib/main.dart`, `README.md`.
- **Créés :** `analysis_options.yaml`, `.gitignore`, **32 fichiers `lib/`** (app,
  core, features, shared), + docs.

## 14. Checks / builds

| Check | Résultat |
|---|---|
| `flutter --version` | ❌ **Flutter non installé** sur cette machine (Windows) |
| `flutter pub get` | non exécuté (Flutter absent) — à lancer par le dev |
| `flutter analyze` | non exécuté — à lancer après `pub get` |
| `flutter build apk` | non exécuté (nécessite SDK Android) |
| Build iOS | **nécessite macOS + Xcode** — non applicable sur Windows |
| Builds web / backend / admin (inchangés) | ✅ (aucune modification) |

> ⚠️ Le scaffold Dart n'a **pas** pu être compilé ici. Il suit les APIs standard
> mais **doit être validé** par `flutter pub get && flutter analyze` sur une
> machine avec Flutter. Ajustements mineurs possibles selon la version exacte du
> SDK (ex. `CardTheme` déprécié en Flutter ≥ 3.27, noms d'icônes lucide).

## 15. Prochaines phases

- **PHASE 66** : installer Flutter, `flutter create` (android/ios), `pub get`,
  `analyze`, corriger les éventuels ajustements de version, premier `run` Android.
- **PHASE 67+** : implémenter les écrans prioritaires (auth complet, compte,
  colis/trajets, réservations) sur le contrat API existant.
- **Phase dédiée paiement** : Checkout mobile + retour deep link (`coligo://`).
- **Phase iOS** : build + tests sur Mac/Xcode.

## 16. Statut

✅ **PHASE 65 validée (architecture).** Scaffold Flutter Android + iOS créé,
compte unique respecté, navigation/thème/API/auth/token storage définis, contrat
web→mobile documenté, contraintes iOS explicitées. Compilation à finaliser par le
dev (Flutter non installé ici).
