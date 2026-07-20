# ColiGo — Feuille de route mobile (Flutter)

**Mis à jour :** 2026-07-19 (PHASE 72-D).

Réf. : [`phase-65-flutter-architecture.md`](./phase-65-flutter-architecture.md) ·
[`mobile-api-contract.md`](./mobile-api-contract.md).

## Principe

Un seul compte ColiGo. Le web utilisateur est la **référence** fonctionnelle et
visuelle. Android **et** iOS dès la conception.

## Étapes

| Phase | Contenu | État |
|---|---|---|
| **65** | Architecture / scaffold Flutter (app, core, features, shared), navigation, thème, API client, auth/token storage, contrat web→mobile | ✅ |
| **66** | `flutter create` (android/ios) · `pub get` · **`analyze` 0 erreur** · `test` vert · correctifs de version (intl, icônes Lucide, CardThemeData) · identifiants `com.coligo.app` | ✅ **validée** — build APK debug ⚠️ bloqué par la **RAM de la machine** (OOM Gradle, non-code), à relancer avec plus de mémoire ; iOS non buildable sur Windows. Voir [`phase-66`](./phase-66-flutter-install-analyze.md) |
| **67** | Auth mobile complet : **login** + **register** (auto-login) + **restauration de session** + **refresh 401** + **logout** ; **Compte** (infos + badge KYC) ; **Modifier mes informations** (`PATCH /users/:id`) ; navigation protégée | ✅ **validée** — `analyze` 0 erreur, `test` vert (9 tests). Build APK debug **non retenté** (RAM machine). Voir [`phase-67`](./phase-67-auth-account.md) |
| **68** | **Mes colis** + **Créer un colis** (`POST /parcels`) · **Mes trajets** + **Créer un trajet** (`POST /trips`, gestion 403 KYC) · **Marketplace** voyageurs/expéditeurs (`GET /trips`, `GET /parcels`) avec filtres pays ; états loading/empty/error | ✅ **validée** — `analyze` 0 erreur, `test` 18/18 vert. Filtrage « mien » côté client (pas d'endpoint scopé). Build APK **non retenté** (RAM). Voir [`phase-68`](./phase-68-parcels-trips-marketplace.md) |
| **69** | **Mes réservations** (`GET /bookings`) + **détail/suivi** (`GET /bookings/:id`, timeline) · **création de réservation** depuis la marketplace voyageurs (`POST /bookings`, sans paiement) · **Messages** conversations + fil + **envoi** (`GET`/`POST /messaging/...`) | ✅ **validée** — `analyze` 0 erreur, `test` 24/24 vert. Lecture seule côté suivi/paiement ; réservation active hors checkout. Build APK **non retenté** (RAM). Voir [`phase-69`](./phase-69-bookings-tracking-messages.md) |
| **70** | **Portefeuille** (`GET /payments/me/wallet`, lecture seule) · **Notifications** (`GET /notifications/me` + marquage lu) · **KYC** statut (`GET /kyc/me`, affichage) · **Support** (liste + création `POST /support-tickets`) · **Legal** (statique, disclaimer MVP) | ✅ **validée** — `analyze` 0 erreur, `test` 31/31 vert. Wallet lecture seule ; KYC statut seul (upload web) ; Support actif. Build APK **non retenté** (RAM). Voir [`phase-70`](./phase-70-wallet-notifications-kyc-support-legal.md) |
| **71** | **QA mobile complète** (backend local) : revue code+contrat des 12 parcours, endpoints reconfirmés, routage/parsing validés | ✅ **validée** — 1 correctif mineur (libellés paiement `requires_action`/`cancelled`) ; `analyze` 0 erreur, `test` 35/35 vert. QA réseau runtime à rejouer sur émulateur (CORS bloque Flutter Web). Build APK **non retenté** (RAM). Voir [`phase-71`](./phase-71-mobile-qa.md) |
| **72** | **Refonte UI/UX premium** alignée web : design system `lib/shared/ui/` (headers dégradé, cartes, boutons dégradé, badges, bandeaux, états vides, largeur responsive), thème global enrichi, **tous les écrans redesignés** ; aucune logique/route/endpoint touchés | ✅ **validée** — `analyze` 0 erreur, `test` 35/35 vert. Aucune dépendance ajoutée ; code mort supprimé. Rendu à valider visuellement. Build APK **non retenté** (RAM). Voir [`phase-72`](./phase-72-mobile-ui-ux-premium.md) |
| **72-B** | **Polish visuel ciblé** : accueil enrichi + accès **Support** visible, FAB dédupliqué (empty state vs FAB), bouton **retour** harmonisé (toujours haut-gauche), variété des en-têtes (plein/compact/AppBar), formulaires en cartes | ✅ **validée** — `analyze` 0 erreur, `test` 35/35 vert. Aucune logique/route/endpoint touchés. Voir [`phase-72b`](./phase-72b-visual-polish.md) |
| **72-C** | **Accueil fidèle à la référence** (top bar logo/notif/avatar, hero clair + visuel aérien, cartes Envoyer/Publier dégradé, marketplace « Voir tout », accès rapides + Support, carte KYC ; **toggle Expéditeur/Voyageur retiré**) + nav basse arrondie + **en-têtes marketplace centrés** + cartes marketplace améliorées | ✅ **validée** — `analyze` 0 erreur, `test` 35/35 vert. Aucune logique/route/endpoint touchés. Voir [`phase-72c`](./phase-72c-home-marketplace-polish.md) |
| **72-D** | **Système de headers unique synchronisé** (`ColigoPremiumHeader` : list/section/marketplace, même géométrie, retour haut-gauche, **sans icônes décoratives**), suppression de l'ancien header, accueil recodé (greeting retiré), marketplace centré, formulaires sous header synchronisé, empty states remontés, **largeur ≈ 448 px** (rendu téléphone) | ✅ **validée** — `analyze` 0 erreur, `test` 35/35 vert. Aucune logique/route/endpoint touchés. Voir [`phase-72d`](./phase-72d-real-apk-visual-redesign.md) |
| **72-E** | **Headers réellement centrés** (H + V, retour/actions superposés en `Stack`, familles harmonisées) + accueil plus fidèle (cartes d'action avec sous-titre, tuiles rééquilibrées) | ✅ **validée** — `analyze` 0 erreur, `test` 35/35 vert. Aucune logique/route/endpoint touchés. Voir [`phase-72e`](./phase-72e-header-alignment.md) |
| **72-G** | **Correction stricte Accueil** : **toggle Expéditeur/Voyageur supprimé** (hero redevenu `StatelessWidget`), **bug rouge `BOTTOM OVERFLOWED BY 5.0 PIXELS` corrigé** (tuiles Accès rapides `height` 110 + label `Flexible`), section Accès rapides équilibrée, proportions du hero affinées | ✅ **validée** — `analyze` 0 erreur, `test` 35/35 vert. Aucune logique/route/endpoint touchés. Voir [`phase-72g`](./phase-72g-home-final-fix.md) |
| **72-H** | **Refonte visuelle réelle des autres pages** : header partagé enrichi d'une **texture premium** (bulles translucides, visible sur toutes les familles), **ligne d'itinéraire refondue** (puces + trait pointillé + chip avion, sur toutes les cartes colis/trajets/réservations), **filtres marketplace en carte**, tuiles-icônes des cartes en dégradé, texture header Compte. Accueil non touché | ✅ **validée** — `analyze` 0 erreur, `test` 35/35 vert. Aucune logique/route/endpoint touchés. Voir [`phase-72h`](./phase-72h-other-pages-visual-redesign.md) |
| **72-I** | **Final polish pages secondaires** : **itinéraire deux lignes** (départ haut / arrivée bas, villes non tronquées), **états vides remontés + carte explicative** (`hint` sur Mes colis/trajets, Notifications, Messages, Réservations), **Support enrichi** (bloc « Besoin d'aide ? » + sujets fréquents + carte tickets vide), **Portefeuille** (section « Comment fonctionnent vos gains »), **formulaires** (`ColigoFieldSectionLabel` + bouton rapproché). Accueil/headers non régressés | ✅ **validée** — `analyze` 0 erreur, `test` 35/35 vert. Aucune logique/route/endpoint touchés. Voir [`phase-72i`](./phase-72i-final-secondary-polish.md) |
| **Paiement** | Checkout mobile + retour **deep link** (`coligo://payment/...`) + webhook (source de vérité) | ⬜ |
| **iOS** | Build + tests sur **macOS + Xcode** (impossible sur Windows) | ⬜ |
| **Store** | Icônes/splash, permissions, signature, AAB (Play) / IPA (App Store) | ⬜ |

## Garde-fous produit (mobile)

- Jamais « compte voyageur/expéditeur », « Je suis un… », choix de rôle à
  l'inscription, blocage d'accès par rôle.
- `sender`/`traveler` = rôles transactionnels uniquement.
- KYC = garde-fou de sécurité (pas un type de compte).
- Séparer édition profil (`/account/edit`) et vérification identité (`/kyc`).
- Aucune erreur Stripe brute côté client.
