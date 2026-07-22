# PHASE 86-A — Audit contrat tracking / preuves / statuts livraison

**Date :** 2026-07-22 · **Base :** commit `0ea4084` (`test(mobile): harden
notifications security qa`). **Nature :** audit **lecture seule** (backend / web
/ admin / mobile) + documentation. **Aucun code modifié, aucune livraison
confirmée, aucun paiement/payout touché, aucun secret touché, rien commité.**

## Conclusion en une phrase

Le **contrat tracking/livraison backend est complet, sécurisé et déjà utilisé
intégralement par le web** (confirmation par **code OTP à 6 chiffres**, pas de
photo/signature/GPS). **L'admin gère statuts, paiements, payouts et litiges.**
Le **mobile n'affiche qu'une timeline lecture seule** (+ paiement) et **ne peut
pas encore confirmer pickup/delivery**. → **Le backend est prêt : on peut passer
directement à PHASE 86-B (actions tracking mobile)**, en réutilisant le même
contrat que le web. Une **preuve = code OTP** (aucune photo/signature/OTP SMS ni
GPS à implémenter pour le MVP).

---

## 1. Backend tracking / livraison — état : **PRÊT** ✅

Module `apps/backend/api/src/modules/bookings/`.

### 1.1 Endpoints réels (`/bookings`, tous `JwtAuthGuard`)

| Méthode | Endpoint | Qui | Rôle |
|---|---|---|---|
| `POST` | `/bookings` | expéditeur du colis | Créer `{ parcelId, tripId }` (montants recalculés backend) |
| `GET` | `/bookings` | sender/traveler | Liste **scopée** au compte |
| `GET` | `/bookings/:id` | participant/admin | Détail (`findOneForUser` → accès vérifié) |
| `PATCH` | `/bookings/:id` | voyageur (statut) / admin | Avancer statut (`accepted`, `in_transit`, `disputed`) |
| `PATCH` | `/bookings/:id/cancel` | sender/traveler/admin | Annuler (sans remboursement) |
| `PATCH` | `/bookings/:id/cancel-with-refund` | sender/traveler/admin | Annuler + rembourser (booking payé) |
| `PATCH` | `/bookings/:id/release-payment` | **admin uniquement** | Libérer le paiement (crée payout PAYABLE) |
| `PATCH` | `/bookings/:id/confirm-pickup` | **voyageur** (+ admin) | Valider **code de remise** → `picked_up` |
| `PATCH` | `/bookings/:id/confirm-delivery` | **voyageur** (+ admin) | Valider **code de livraison** → `delivered` |

Corps de confirm-pickup/delivery : `{ code: string }` (DTO `ConfirmBookingCodeDto`,
`@IsString @MaxLength(64)`, message métier « code obligatoire » si vide).

### 1.2 Endpoints qui n'existent PAS (à ne pas inventer)

- Aucun endpoint d'**upload de preuve** (photo / signature / document).
- Aucun endpoint de **tracking GPS** / position temps réel.
- Aucun endpoint « proof » / « delivery-photo » / « signature ».
- Aucun **OTP par SMS/email** distinct : le code est généré et stocké sur le
  booking, transmis via `GET /bookings/:id`.
- Pas de webhook de position transporteur.

### 1.3 Statuts

`BookingStatus` : `pending → accepted → picked_up → in_transit → delivered`
(+ `cancelled`, `disputed`).
`BookingPaymentStatus` : `unpaid`, `pending`, `paid`, `released`, `refunded`,
`failed`.

Champs de preuve/horodatage sur `BookingEntity` : `pickupCode`, `deliveryCode`
(6 chiffres, `generateBookingCode`), `pickupConfirmedAt`, `deliveryConfirmedAt`.
**Aucun champ photo/signature/lat-lng.**

### 1.4 Transitions autorisées (invariants backend)

- `pending → accepted` : voyageur (ou admin), depuis `pending` uniquement.
- `accepted → picked_up` : **uniquement** via `confirm-pickup` avec code valide,
  **paiement = `paid`**, pas déjà confirmé. Le PATCH générique **refuse**
  `picked_up` (« doit être confirmée avec le code de remise »).
- `picked_up → in_transit` : voyageur (ou admin) via PATCH `:id`, exige
  `picked_up` + `paid`.
- `in_transit → delivered` : **uniquement** via `confirm-delivery` avec code
  valide, `in_transit` + `paid`, pas déjà confirmé. PATCH générique **refuse**
  `delivered`.
- `→ cancelled` / `→ disputed` : voir cancel / disputes.
- États **terminaux** (`cancelled`, `delivered`, `disputed`) : plus modifiables.
- **Important :** même l'admin **ne peut pas** forcer `picked_up`/`delivered`
  sans le code (`validateStatusTransition` s'applique à l'admin aussi).

### 1.5 Comment pickup / delivery sont confirmés

Modèle **code OTP partagé** :
- À la création, le backend génère `pickupCode` et `deliveryCode` (6 chiffres).
- **C'est le voyageur qui saisit le code** (`validateTravelerActionActor`) :
  l'expéditeur communique le code de remise au voyageur au moment du dépôt ; le
  destinataire communique le code de livraison au moment de la remise.
- `validateSubmittedCode` : code obligatoire, non vide, **égalité stricte** avec
  le code attendu (sinon 400 « Code invalide »).
- Horodatage : `pickupConfirmedAt` / `deliveryConfirmedAt` posés au moment de la
  confirmation.

### 1.6 Preuve de livraison

| Type de preuve | Existe ? |
|---|---|
| **Code OTP** (remise + livraison) | ✅ (mécanisme de preuve principal) |
| Horodatage confirmation | ✅ (`pickupConfirmedAt`, `deliveryConfirmedAt`) |
| Photo | ❌ |
| Signature | ❌ |
| OTP SMS/email dédié | ❌ (code stocké/lu via API) |
| Document / upload image | ❌ |
| Géolocalisation | ❌ |
| Commentaire de livraison | ❌ |
| Preuve saisie par l'admin | ❌ |

→ La preuve MVP existe déjà (code + horodatage). Photo/signature/GPS = **phase
séparée** (86-D / 86-E), non nécessaire au tracking MVP.

### 1.7 Sécurité — le backend empêche-t-il les abus ?

- Mauvais utilisateur : `confirm-pickup`/`confirm-delivery` → **voyageur
  uniquement** (403). Consultation → participant/admin uniquement.
- Double confirmation : bloquée (`pickupConfirmedAt`/`deliveryConfirmedAt` déjà
  posés → 400 « déjà confirmée »).
- Transition incohérente : bloquée (code requis, paiement requis, ordre imposé).
- Libération paiement : **admin uniquement** (`validateBookingReleaseAccess`),
  exige `delivered` + `paid`, refuse s'il existe déjà un payout (anti-double
  versement).

### ⚠️ 1.8 Risque relevé (à confirmer/durcir en phase backend — NON corrigé ici)

`BookingsService.update()` (PATCH `/bookings/:id`) applique `validateStatusActor`
**seulement si `dto.status` est fourni**. Un corps ne contenant **que**
`paymentStatus` (ex. `{ paymentStatus: 'released' }` ou `'paid'`) n'est pas
soumis à un contrôle d'acteur/propriétaire dans cette méthode (`update` utilise
`findOne`, sans `validateBookingAccess`). Impact potentiel : un utilisateur
authentifié pourrait modifier le `paymentStatus` **du booking** (champ enum) sans
être admin. **Aucun mouvement d'argent réel** n'en découle (la libération réelle
passe par `releasePaidBooking`, admin-only, qui lit l'entité `Payment`), mais
c'est une **incohérence d'intégrité** (ex. faire croire à un `paid`/`released`)
qui mérite vérification. **À traiter dans une sous-phase backend dédiée** — hors
périmètre de cette phase mobile (aucune modification backend autorisée ici).

---

## 2. Paiement / payout lié à la livraison — état : **PRÊT** ✅

- **Rétention :** à la création `paymentStatus = unpaid`, puis `paid` après
  Stripe Checkout. Les fonds restent retenus (pas de transfert automatique).
- **Libération :** `PATCH /bookings/:id/release-payment` → `releasePaidBooking` :
  **admin uniquement**, exige `status = delivered` **et** `paymentStatus = paid`,
  passe `paymentStatus → released` et **crée un payout `PAYABLE`** (provider
  `MANUAL`, aucun virement Stripe Connect automatique — « versement à traiter par
  l'équipe ColiGo »).
- **Qui libère :** admin seulement. Un participant ne peut pas libérer.
- **Litige :** les résolutions de dispute pilotent aussi le payout
  (`release_traveler_payment`, `refund_sender`, `partial_refund`). Un booking
  `disputed` est terminal côté tracking.
- **Refund :** `cancel-with-refund` → `refundPaidBooking` (exige `paid`, statuts
  non terminaux) → Stripe refund + `refunded`.

**Réponses clés :**
- Livraison = libération automatique ? **Non** — libération = action **admin**
  après `delivered`.
- Livraison nécessite action admin ? **Oui** pour la libération des fonds.
- Litige bloque le payout ? **Oui** — géré côté admin/disputes.
- Le mobile doit-il afficher ou déclencher ? Le mobile peut **déclencher**
  confirm-pickup / confirm-delivery / cancel / cancel-with-refund (participant),
  mais **jamais** release-payment (admin-only). Le reste = **affichage**.

---

## 3. Web utilisateur — état : **TRACKING RÉEL COMPLET** ✅

Page `apps/web/src/app/bookings/page.tsx` (référence contractuelle).

- Timeline / statuts réels (`pending`…`delivered`, `cancelled`, `disputed`).
- **Le voyageur confirme pickup/delivery** en saisissant le code : appels
  `PATCH /bookings/:id/confirm-pickup` et `.../confirm-delivery` avec `{ code }`.
- Avance `in_transit` via `PATCH /bookings/:id` (`{ status: 'in_transit' }`).
- Annulation : `PATCH /bookings/:id/cancel` et `.../cancel-with-refund`.
- Codes `pickupCode` / `deliveryCode` **affichés au participant** (le sender/le
  destinataire les communiquent au voyageur).
- **Preuves :** aucune photo/signature — seulement le **code** (identique au
  backend).
- Gestion des actions conditionnée au rôle (sender vs traveler) et au statut.
- Fichier `page.tsx.backup_senders_fr_*` = **sauvegarde**, à ignorer (pas de code
  factice actif ; l'implémentation vivante est réelle).

**Réponses clés :** le web a un tracking réel ✅ ; l'expéditeur **ne confirme
pas** la réception (c'est le **voyageur** qui saisit le code de livraison remis
par le destinataire) ; le voyageur confirme pickup **et** delivery ; les preuves
= codes ; endpoints ci-dessus ; **le même contrat est réutilisable tel quel côté
mobile.**

---

## 4. Admin — état : **PRÊT** ✅

- **`admin/bookings`** : voit tous les statuts, peut **changer le statut**
  (`PATCH /bookings/:id`) — mais **pas** forcer `picked_up`/`delivered` (code
  requis, invariant backend). Peut `accepted`, `in_transit`, `cancelled`,
  `disputed`.
- **`admin/payments`** : `mark-paid` (`PATCH /payments/:id/mark-paid`,
  admin-only).
- **`admin/payouts`** : transitions `processing` / `mark-paid` / `failed`
  (`PATCH /payouts/:id/...`). Source « Livraison confirmée » = `booking_release`.
- **`admin/disputes`** : résolutions `refund_sender`, `release_traveler_payment`,
  `partial_refund`.

**Réponses clés :** l'admin voit le tracking ✅ ; peut corriger/forcer un statut
(sauf `picked_up`/`delivered` sans code) ; peut libérer les fonds ✅ ; gère les
litiges liés à la livraison ✅. Risque : voir §1.8 (mise à jour `paymentStatus`
non gardée par acteur dans `update`) — à confirmer côté backend.

---

## 5. Mobile — état : **AFFICHAGE SEUL (pas d'actions tracking)** ⚠️

`apps/mobile/lib/features/bookings/` + `shared/models/booking.dart`.

- `booking.dart` : parse `status`, `paymentStatus`, `pickupCode`, `deliveryCode`,
  montants, `parcel`, `trip` (tolérant). **Ne parse pas** `pickupConfirmedAt` /
  `deliveryConfirmedAt`.
- `booking_service.dart` : **`list` / `getOne` / `create` uniquement** — aucune
  action confirm/cancel/release.
- `booking_detail_screen.dart` : **timeline visuelle** (`_TimelineRow`, 5
  étapes), état cancelled/disputed, résumé, colis, trajet, **affichage des
  codes**, bouton **Payer maintenant** (sender), ouvrir la conversation. Commenté
  « **lecture seule** : aucun changement de statut ».
- Tests : `test/booking_model_test.dart` (modèle) — pas de test d'action
  tracking (aucune action à tester pour l'instant).

**Réponses clés :** le mobile **affiche** statut + timeline + codes ; **ne peut
pas** confirmer pickup ; **ne peut pas** confirmer delivery ; **ne peut pas**
ouvrir/uploader de preuve (aucune preuve upload n'existe côté backend) ; la
timeline est utile mais **statique**.

**Ce qui manque pour un tracking MVP mobile :**
1. `booking_service` : `confirmPickup(id, code)`, `confirmDelivery(id, code)`,
   `cancel(id)`, `cancelWithRefund(id)` (endpoints existants).
2. UI voyageur : saisie du code + bouton confirmer remise / confirmer livraison,
   bouton passer `in_transit` (PATCH `:id`).
3. UI participant : annuler / annuler+rembourser (selon statut/paiement).
4. Refresh liste + détail + notifications après action ; messages d'erreur
   propres (codes invalides, mauvais statut).
5. (Optionnel) parser `pickupConfirmedAt` / `deliveryConfirmedAt` pour horodater
   la timeline.

---

## 6. Tableau de compatibilité (besoins tracking mobile)

| Besoin tracking mobile | Backend | Web | Admin | Mobile | Action nécessaire | Risque |
|---|---|---|---|---|---|---|
| Voir timeline réservation | ✅ | ✅ | ✅ | ✅ | — (déjà affiché) | faible |
| Voir statut pickup | ✅ | ✅ | ✅ | ✅ | — | faible |
| Voir statut transit | ✅ | ✅ | ✅ | ✅ | — | faible |
| Voir statut delivered | ✅ | ✅ | ✅ | ✅ | — | faible |
| Confirmer pickup (voyageur) | ✅ | ✅ | ✅ | ❌ | **86-B** : action mobile + code | moyen |
| Confirmer delivery (voyageur) | ✅ | ✅ | ✅ | ❌ | **86-B** : action mobile + code | moyen |
| Empêcher mauvais utilisateur | ✅ (403) | ✅ | ✅ | n/a | UI : masquer actions hors rôle | faible |
| Empêcher double confirmation | ✅ (400) | ✅ | ✅ | n/a | UI : gérer message + désactiver | faible |
| Preuve de livraison | ✅ (code+horodatage) | ✅ | ✅ | partiel (affiche code) | 86-B : utiliser le code | faible |
| Photo / signature / OTP SMS | ❌ | ❌ | ❌ | ❌ | **86-D** (backend d'abord) | élevé si requis |
| Notification pickup | ✅ (sender) | ✅ | ✅ | ✅ (in-app) | — | faible |
| Notification delivery | ✅ (les deux) | ✅ | ✅ | ✅ (in-app) | — | faible |
| Litige après livraison | ✅ (disputed) | ✅ | ✅ | ❌ | **86-F** si besoin | moyen |
| Release paiement | ✅ (**admin only**) | — | ✅ | ❌ (interdit) | **ne pas** exposer au mobile | élevé si exposé |
| Payout voyageur | ✅ (admin) | — | ✅ | affichage wallet | — | faible |
| Annulation / remboursement | ✅ | ✅ | ✅ | ❌ | **86-B** (participant) | moyen |
| Tracking GPS | ❌ | ❌ | ❌ | ❌ | **86-E** (à part) | élevé si requis |
| Historique horodaté | ✅ (`*ConfirmedAt`) | partiel | ✅ | ❌ | 86-B optionnel | faible |

---

## 7. Stratégie MVP recommandée

Le backend et le web sont **prêts et alignés**. Le MVP mobile consiste à
**réutiliser le contrat existant** (aucun nouvel endpoint) :

1. Ajouter au `booking_service` mobile : `confirmPickup`, `confirmDelivery`,
   `cancel`, `cancelWithRefund` (PATCH existants).
2. Ajouter les actions dans `booking_detail_screen` **en fonction du rôle et du
   statut** (voyageur : pickup/in_transit/delivery ; participant : cancel/refund),
   en miroir des conditions du web.
3. **Ne jamais** exposer `release-payment` (admin only).
4. **Preuve = code OTP** (déjà affiché) ; aucune photo/signature/GPS au MVP.
5. Messages d'erreur propres (code invalide, mauvais statut, déjà confirmé) et
   refresh (détail + liste + badge notifications) après action.

---

## 8. Plan de sous-phases recommandé

- **PHASE 86-B — Actions tracking mobile** (recommandée **maintenant**, backend
  prêt) : confirm-pickup / in_transit / confirm-delivery / cancel / refund,
  gardés par rôle + statut, avec le code OTP existant.
- **PHASE 86-C — QA sécurité tracking mobile** : rôles, double confirmation,
  transitions incohérentes, erreurs réseau, aucune action admin exposée.
- **PHASE 86-D — Preuves livraison (photo/signature)** : **backend d'abord**
  (nouveaux champs/endpoints), puis mobile. Séparée car le contrat n'existe pas.
- **PHASE 86-E — Tracking GPS** : à part (backend + permissions device), non
  requis pour le MVP.
- **PHASE 86-F — Litiges livraison / payout mobile** : si l'on veut permettre au
  participant d'ouvrir/suivre un litige depuis le mobile.
- **(Backend, hors mobile) — Durcissement `update` paymentStatus** : traiter le
  risque §1.8.

**Recommandation immédiate : PHASE 86-B (mobile tracking actions).** Le backend
et le web sont déjà prêts ; ne pas commencer par le backend, sauf pour le point
de durcissement §1.8 (à planifier indépendamment).
