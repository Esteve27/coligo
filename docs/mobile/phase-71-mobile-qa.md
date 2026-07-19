# PHASE 71 — QA mobile complète (backend local)

**Date :** 2026-07-19 · **Statut :** ✅ validée.
**Périmètre :** `apps/mobile/**` + docs uniquement. Backend lu en **lecture
seule** pour reconfirmer les contrats. Aucun changement web / admin / backend /
Stripe / migration.

Réf. : [`mobile-api-contract.md`](./mobile-api-contract.md) ·
[`phase-67-auth-account.md`](./phase-67-auth-account.md) ·
[`phase-68-parcels-trips-marketplace.md`](./phase-68-parcels-trips-marketplace.md) ·
[`phase-69-bookings-tracking-messages.md`](./phase-69-bookings-tracking-messages.md) ·
[`phase-70-wallet-notifications-kyc-support-legal.md`](./phase-70-wallet-notifications-kyc-support-legal.md).

---

## 1. Méthode

QA **au niveau code + contrat** : revue systématique de chaque écran (config,
routage, providers, parsing) confrontée aux **réponses réelles du backend**
(controllers/services/entités lus en read-only), plus `flutter analyze` et
`flutter test`. Correctifs limités aux bugs fonctionnels/incohérences (Étape 4).

> ⚠️ **QA runtime réseau non exécutée dans cet environnement.** Pas d'émulateur
> Android disponible ici ; un lancement Flutter **Web/Chrome** serait **bloqué
> par le CORS** du backend (dev CORS = `localhost:3000/3001` uniquement — une app
> **native** n'est pas concernée). Les appels API réels sont donc à rejouer sur
> émulateur Android lors du test visuel dédié. La QA ci-dessous valide le code,
> le routage et la **conformité des payloads/parsing** au backend.

---

## 2. Endpoints confirmés (utilisés par l'app = existants au backend)

| Domaine | Endpoints | Vérifié |
|---|---|---|
| Auth | `POST /auth/login` · `/auth/register` · `/auth/refresh` · `/auth/logout` · `GET /users/me` · `PATCH /users/:id` | ✅ |
| Colis | `GET /parcels` · `POST /parcels` | ✅ |
| Trajets | `GET /trips` · `POST /trips` | ✅ |
| Réservations | `GET /bookings` · `GET /bookings/:id` · `POST /bookings` | ✅ |
| Messagerie | `GET /messaging/conversations` · `GET /messaging/bookings/:id/messages` · `POST /messaging/bookings/:id/messages` | ✅ |
| Portefeuille | `GET /payments/me/wallet` | ✅ |
| Notifications | `GET /notifications/me` · `PATCH /notifications/:id/read` · `PATCH /notifications/me/read-all` | ✅ |
| KYC | `GET /kyc/me` | ✅ |
| Support | `GET /support-tickets/me` · `POST /support-tickets` | ✅ |

**Contrôles transverses :**
- `API_BASE_URL` : surcharge `--dart-define` respectée ; défaut émulateur
  `http://10.0.2.2:4000/api/v1`. Aucune URL codée en dur ailleurs.
- **Aucune route de navigation cassée** : les 17 cibles `context.push/go`
  correspondent toutes à une route déclarée (`/bookings/:id`, `/messages/:bookingId`,
  `/support/new`, etc.).
- **Token access/refresh** : injection `Bearer` + refresh single-flight sur 401
  (routes `/auth/*` exclues, pas de récursion).
- **Garde GoRouter** : non connecté → `/login` ; `unknown` → `/splash` ; pas de
  boucle (redirection idempotente).
- **Listes non nulles** : tous les `.first` portent sur des constantes non vides
  (`coligoCountries`, `country.cities`) ; le seul `as` est gardé par `is`.

---

## 3. Parcours QA vérifiés (code + contrat)

| # | Parcours | Résultat |
|---|---|---|
| 1 | **Auth** — inscription / connexion / restauration / refresh 401 / logout / redirection | ✅ conforme |
| 2 | **Compte** — profil, édition (`PATCH /users/:id`, relecture réponse), badge KYC, liens Wallet/KYC/Notif/Support/Legal | ✅ conforme |
| 3 | **Colis** — vide / création / retour liste / invalidation / pays-villes cohérents / form incomplet bloqué | ✅ conforme |
| 4 | **Trajets** — vide / création / **403 `TRAVELER_KYC_REQUIRED`** géré (action « Vérifier mon identité ») / retour liste | ✅ conforme |
| 5 | **Marketplace** — voyageurs/expéditeurs, filtres pays, vide, **Réserver côté expéditeur uniquement**, données partielles tolérées | ✅ conforme |
| 6 | **Réservations** — liste (scopée backend), détail, **timeline** statut, création depuis marketplace, erreurs propres | ✅ conforme |
| 7 | **Messages** — conversations, fil, **envoi réel**, vide, absence tolérée | ✅ conforme |
| 8 | **Wallet** — solde `availableUsd`, tuiles, transactions, **aucun bouton paiement/retrait**, note lecture seule | ✅ conforme |
| 9 | **Notifications** — liste, vide, **marquer lu** (item + tout), pas de crash si vide | ✅ conforme |
| 10 | **KYC** — statut (non vérifié / pending / review / vérifié / rejeté), aucun faux upload, renvoi web clair | ✅ conforme |
| 11 | **Support** — vide, formulaire (validation sujet/message), **création `POST`**, retour liste + invalidation | ✅ conforme |
| 12 | **Legal** — 6 sections + disclaimer MVP visibles, retour propre | ✅ conforme |

**Conformité de parsing vérifiée contre le backend :**
- `GET /bookings` / `/bookings/:id` → entité brute (relations `parcel/trip/sender/traveler`, `pickupCode/deliveryCode`) ⇒ `Booking.fromJson` OK.
- `GET /messaging/conversations` → `{ bookingId, booking, lastMessage, unreadCount, otherUser, updatedAt }` ⇒ OK.
- `GET /trips` → `traveler` projeté `{ firstName, lastName, … }` ⇒ `travelerName` OK.
- `GET /notifications/me`, `GET /support-tickets/me` → **tableaux** ⇒ parsing liste OK.
- `GET /kyc/me` → dossier **ou `null`/corps vide** ⇒ `KycService` renvoie un modèle vide sans crash.
- `GET /payments/me/wallet` → `{ currency, summary, transactions }` ⇒ défauts à zéro si champ absent.

---

## 4. Bugs

### Trouvés & corrigés
- **BUG-71-01 (mineur, corrigé)** — les statuts de paiement `requires_action` et
  `cancelled` (enum `PaymentStatus`, possibles dans les transactions wallet)
  n'étaient pas traduits → **snake_case brut** affiché. Ajout des libellés FR/EN
  dans `AppStrings.paymentStatusLabel` + test dédié (`status_labels_test.dart`).

### Trouvés & non corrigés (non bloquants — documentés)
- **Badge KYC du Compte = instantané de session** : reflète `isKycVerified` au
  moment du login/restore. S'il change côté serveur pendant la session, il
  s'actualise au prochain `restore` (relance/reconnexion). Non bloquant.
- **Code mort** : `shared/widgets/placeholder_screen.dart` et la chaîne
  `comingSoon` ne sont plus référencés (tous les écrans sont réels). Laissés en
  place (hors périmètre « pas de redesign », inoffensifs).
- **Flutter Web + backend local = CORS** : QA réseau via Chrome bloquée par la
  politique CORS du backend (dev). Sans objet pour l'app **native**.

Aucun bug **bloquant** trouvé.

---

## 5. Actions non testées (faute de runtime réseau ici)
- Allers-retours réseau réels (login → token stocké → appels authentifiés).
- Refresh-on-401 live (implémenté et couvert en logique, non exercé runtime).
- Effets de bord backend observés en direct (capacité trajet ↓, colis → booked).
- Marquage lu serveur à l'ouverture d'une conversation (implémenté côté backend).

À rejouer lors du **test visuel Android** (PHASE dédiée / RAM).

---

## 6. Qualité

| Contrôle | Commande (`apps/mobile`) | Résultat |
|---|---|---|
| Dépendances | `flutter pub get` | ✅ OK |
| Analyse statique | `flutter analyze` | ✅ **0 erreur** |
| Tests | `flutter test` | ✅ **35/35 vert** (dont `status_labels_test.dart`) |
| Build APK debug | `flutter build apk --debug` | ⏸️ **non retenté** (RAM machine — phase dédiée) |

---

## 7. Limites restantes (rappel)
- Listes non paginées ; filtrage « mien » colis/trajets côté client (pas
  d'endpoint scopé) ; wallet & KYC en lecture ; support sans fil/pièce jointe ;
  pas de paiement/checkout/payout ; pas de push ni de temps réel ; legal indicatif ;
  build APK dépendant de la RAM.

---

## 8. Recommandations pour PHASE 72 (UI/UX mobile premium)
1. **Design system** : tokens (espacements, typo, ombres) déjà dans `theme.dart` —
   étendre (états focus/disabled, dark mode optionnel).
2. **Skeletons** plutôt que spinners pleine page (listes colis/trajets/résa/wallet).
3. **Empty states illustrés** cohérents (icône + CTA) — factoriser `EmptyStateView`.
4. **En-têtes** : titres condensés, sous-titres contextuels, `SliverAppBar` doux.
5. **Cartes** : hiérarchie visuelle (badge statut, montant proéminent, méta discrète).
6. **Accessibilité** : tailles de police dynamiques, contrastes, `Semantics`.
7. **Micro-interactions** : transitions de route, feedback tactile, pull-to-refresh animé.
8. **Nettoyage** : retirer `placeholder_screen.dart` / `comingSoon` si toujours inutilisés.
9. **Test visuel Android** (émulateur/appareil) pour valider le rendu réel + APK debug.
