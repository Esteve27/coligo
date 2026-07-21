# PHASE 84-A — Audit contrat paiement / réservation (avant paiement mobile)

**Date :** 2026-07-21 · **Base :** commit `c1fa358`. **Nature :** audit
contractuel **lecture seule** (backend/web/admin/mobile) + doc. **Aucun code
modifié, aucun paiement réel, aucun secret touché, rien commité.**

## Conclusion en une phrase

Le **backend paiement est complet et sécurisé** (Stripe **Checkout hébergé** +
**webhook** source de vérité, avec **support mobile explicite** via deep link
`coligo://payment/...`). Le **web et l'admin l'utilisent déjà en entier**. Le
**mobile n'a aucun paiement** (il crée des réservations et lit le portefeuille).
→ **On peut aller directement au checkout mobile** (Stratégie A, sans SDK Stripe
mobile), sans toucher backend/web/admin.

---

## 1. Backend paiement — état : **PRÊT** ✅

Module `apps/backend/api/src/modules/payments/`.

### Endpoints réels (`/payments`)

| Méthode | Endpoint | Accès | Description |
|---|---|---|---|
| `POST` | `/payments/webhook` | Stripe (signature) | **Source de vérité** : `checkout.session.completed`, `async_payment_succeeded/failed`, `payment_intent.payment_failed` ; idempotent |
| `POST` | `/payments/create-checkout-session` | user (sender) | `{ bookingId (UUID), platform? 'web'\|'mobile' }` → `{ payment, checkout:{ sessionId, url }, paid }` |
| `POST` | `/payments/confirm-checkout-session` | user | `{ sessionId }` → confirme au retour (complète si `paid`) |
| `POST` | `/payments/bookings/:bookingId/initiate` | user (sender) | équivalent de create-checkout-session (par bookingId) |
| `PATCH` | `/payments/bookings/:bookingId/refund` | sender/traveler/admin | remboursement Stripe |
| `PATCH` | `/payments/bookings/:bookingId/release` | **admin** | libère le paiement voyageur (crée un payout PAYABLE) |
| `PATCH` | `/payments/:id/mark-paid` | **admin** | marquage manuel payé (test/manuel) |
| `GET` | `/payments` | user (scopé) / admin | liste |
| `GET` | `/payments/me/wallet` | user | **déjà utilisé mobile** (solde/résumé) |
| `GET` | `/payments/:id` | owner/admin | détail |

**Aucun endpoint manquant** pour un checkout mobile.

### Deep link mobile (déjà prévu backend)

`buildCheckoutReturnUrls('mobile')` → **`coligo://payment/success?session_id={CHECKOUT_SESSION_ID}`**
et **`coligo://payment/cancel`** (scheme = `MOBILE_APP_SCHEME`, défaut `coligo`).
Le contrat de retour mobile **existe déjà** côté backend.

### Statuts

- **PaymentStatus** : `pending`, `requires_action`, `paid`, `released`,
  `refunded`, `failed`, `cancelled`.
- **BookingPaymentStatus** : `unpaid`, `pending`, `paid`, `released`, `refunded`,
  `failed`.

### Montants & frais (serveur)

Tous **calculés côté serveur** (jamais client) : `platformFixedFeeUsd`,
`weightFeeUsd`, `platformCommissionUsd`, `amountUsd`, `platformFeeUsd`,
`travelerPayoutUsd`. Le paiement reprend les montants du **booking**.

### Modèle de sécurité (vérifié)

- **Payer la réservation d'autrui : impossible** — `validateBookingPaymentAccess`
  : seul l'**expéditeur** (ou admin) peut initier le paiement.
- **Double paiement : impossible** — `validateBookingPayable` refuse si
  `paymentStatus ∈ {paid, released, refunded, failed}` ; `initiateBookingPayment`
  court-circuite si un paiement `PAID` existe déjà.
- **Paiement seulement après acceptation** — booking doit être `ACCEPTED`.
- **Confirmation** — **webhook** signé (source de vérité) **+**
  `confirm-checkout-session` au retour ; les deux appellent `completePaidPayment`
  (idempotent).
- **Payout séparé du paiement** — `release` (admin) crée un payout `PAYABLE` ;
  aucun transfert Stripe Connect automatique (traité par l'équipe ColiGo).
- **mark-paid & release = admin-only**. Erreurs Stripe **masquées** (aucun
  secret/stack/clé exposé). Stripe **test** imposé (`sk_test_`).

---

## 2. Backend réservations — état : **PRÊT** ✅

Module `bookings/`. Endpoints : `POST` (create), `GET`, `GET/:id`, `PATCH/:id`,
`PATCH/:id/cancel`, `/cancel-with-refund`, `/release-payment`,
`/confirm-pickup`, `/confirm-delivery`.

- **Création** : `{ parcelId, tripId }` (par l'expéditeur), statut `pending`.
- **Devient payable** quand le booking passe `accepted` (paiement autorisé
  seulement à ce statut).
- **Passe à `paid`** via webhook/confirm (paiement Stripe réussi).
- **Statuts** : `pending → accepted → picked_up → in_transit → delivered`
  (+ `cancelled`, `disputed`).
- Capacité/poids gérés (restauration au refund). Refund/litige gérés (module
  disputes + refund partiel/total).
- **Risque** : le paiement dépend de l'acceptation ; côté mobile il faudra guider
  l'utilisateur (payer visible uniquement quand `accepted` & non payé).

---

## 3. Web utilisateur paiement — état : **RÉEL & COMPLET** ✅

`apps/web/src/app/bookings/page.tsx` + `apps/web/src/app/payments/success/page.tsx`
consomment `/payments/create-checkout-session` puis **redirigent vers Stripe
Checkout**, et `/payments/confirm-checkout-session` au retour succès.

- ✅ Paiement **réel** via **Stripe Checkout** (hébergé), **pas de PaymentIntent
  custom**, **pas de placeholder**.
- ✅ **Le mobile peut reprendre exactement le même contrat** (create → open URL →
  confirm), en passant `platform: 'mobile'` pour obtenir le retour deep link.

---

## 4. Admin paiement — état : **COMPLET** ✅

Pages admin : `payments`, `payouts`, `bookings`, `disputes`.

- ✅ L'admin **voit** les paiements (`GET /payments` renvoie tout pour un admin).
- ✅ L'admin peut **libérer les fonds** (`release` → payout `PAYABLE`) et **gérer
  les payouts** (`/payouts/bookings/:id/prepare`, `processing`, `mark-paid`,
  `failed`).
- ✅ L'admin peut **marquer payé manuellement** (`/payments/:id/mark-paid`,
  admin-only).
- **Risque de bypass : non** — actions sensibles **admin-guardées** ; le payer ne
  peut payer que sa propre réservation `accepted` ; montants serveur.

---

## 5. Mobile paiement — état : **ABSENT** ⚠️

- `booking_service.dart` : `list()`, `getOne()`, `create({parcelId, tripId})`
  uniquement.
- `wallet_screen.dart` : lit `GET /payments/me/wallet` (lecture seule).
- Libellés `paymentStatusLabel(...)` présents (affichage statut).
- **Aucun** bouton « Payer », **aucun** appel checkout/initiate/confirm,
  **aucune** gestion de deep link. Le scheme **`coligo://` n'est PAS enregistré**
  (ni intent-filter Android, ni `CFBundleURLTypes` iOS).

**Manque pour un paiement mobile réel :**
1. **Enregistrer le deep link `coligo://`** (Android `intent-filter`
   VIEW/BROWSABLE + iOS `CFBundleURLTypes`) et une route
   `/payment/success` + `/payment/cancel`.
2. **Bouton « Payer »** sur le détail réservation (visible si `status ==
   accepted`, `paymentStatus ∈ {unpaid, pending, failed}`, utilisateur = sender).
3. `POST /payments/create-checkout-session { bookingId, platform: 'mobile' }` →
   ouvrir `checkout.url` (**`url_launcher` déjà présent**) dans le navigateur.
4. Au retour `coligo://payment/success?session_id=…` →
   `POST /payments/confirm-checkout-session { sessionId }` → rafraîchir
   booking + wallet ; gérer `coligo://payment/cancel`.
5. **Aucun SDK Stripe mobile** requis.

### Stratégie mobile la plus sûre (MVP)

| Option | Verdict |
|---|---|
| **A. Stripe Checkout hébergé + deep link** | ✅ **Recommandée** — déjà supportée backend (`platform:'mobile'`), réutilise le contrat web, `url_launcher` déjà présent, aucun SDK lourd, PCI géré par Stripe |
| B. Stripe PaymentSheet (SDK mobile) | ❌ pour MVP — ajoute `flutter_stripe`, config native, clés publiables, plus de surface |
| C. Paiement sur le web ColiGo | ⚠️ repli acceptable, moins natif |
| D. Autre | — |

→ **MVP = Option A**.

---

## 6. Mobile money Afrique / PayPal — **ABSENT**

- `PaymentProvider` = `stripe | manual` uniquement. Aucun **Orange/MTN/Moov/Wave/
  PayPal** dans le code paiement (les 2 « paypal » trouvés sont dans la
  **modération anti-fraude** AI/messaging, pas un moyen de paiement).
- **À traiter en phase séparée** (84-F). **Impact architecture fort** : chaque
  fournisseur = intégration + webhooks + réconciliation + statuts dédiés + tests.
  **Ne pas mélanger** avec le MVP Stripe.

---

## 7. Tableau de compatibilité

| Besoin paiement mobile | Backend ? | Web ? | Admin ? | Mobile ? | Action nécessaire | Risque |
|---|---|---|---|---|---|---|
| Créer réservation | ✅ `POST /bookings` | ✅ | ✅ | ✅ | aucune | faible |
| Calcul montant serveur | ✅ | ✅ | ✅ | ✅ (lecture) | aucune | faible |
| Créer paiement | ✅ create-checkout-session | ✅ | — | ❌ | **mobile** | moyen |
| Ouvrir checkout | ✅ (`checkout.url`) | ✅ | — | ❌ | **ouvrir URL (url_launcher)** | moyen |
| Confirmer via webhook | ✅ `/payments/webhook` | ✅ | — | — (n/a) | aucune (serveur) | faible |
| Booking → paid/confirmed | ✅ (webhook + confirm) | ✅ | ✅ | ❌ | **confirm au retour** | moyen |
| Empêcher double paiement | ✅ | ✅ | ✅ | — | aucune | faible |
| Empêcher paiement d'autrui | ✅ (sender only) | ✅ | ✅ | — | aucune | faible |
| Afficher statut paiement | ✅ | ✅ | ✅ | ✅ (labels) | aucune | faible |
| Gérer échec/annulation | ✅ (`failed`/`cancel`) | ✅ | ✅ | ❌ | **UI retour cancel/fail** | moyen |
| Refund / litige | ✅ | ✅ | ✅ | — | (hors MVP mobile) | faible |
| Wallet voyageur | ✅ `/me/wallet` | ✅ | ✅ | ✅ | aucune | faible |
| Payout voyageur | ✅ (admin, PAYABLE) | — | ✅ | — | aucune | faible |
| Commission ColiGo | ✅ (serveur) | ✅ | ✅ | — | aucune | faible |
| Preuve paiement | ✅ (transaction + wallet) | ✅ | ✅ | partiel | affichage détail | faible |
| Notification paiement | ✅ (in-app + email) | ✅ | ✅ | ✅ (notifications) | aucune | faible |
| Mobile money Afrique | ❌ | ❌ | ❌ | ❌ | **phase séparée 84-F** | élevé (archi) |

---

## 8. Fichiers principaux lus

- Backend : `payments/{payments.controller,payments.service}.ts`,
  `payments/dto/*`, `bookings/bookings.controller.ts`,
  `payouts/payouts.controller.ts`, entités
  `payment-transactions.entity.ts`, `bookings.entity.ts`.
- Web : `apps/web/src/app/bookings/page.tsx`,
  `apps/web/src/app/payments/success/page.tsx`.
- Admin : `apps/admin/src/app/{payments,payouts,bookings,disputes}/`.
- Mobile : `features/bookings/booking_service.dart`, `wallet/wallet_screen.dart`,
  `AndroidManifest.xml`, `ios/Runner/Info.plist`, `pubspec.yaml`.

## 9. Recommandation d'implémentation (sous-phases)

Backend/web/admin **déjà prêts** → on **saute** 84-B backend & 84-C hardening :

- ~~PHASE 84-B backend paiement~~ → **inutile** (Checkout + webhook + mobile OK).
- ~~PHASE 84-C web/admin hardening~~ → **inutile** (complet, sécurisé).
- **PHASE 84-B (recommandée) — Mobile payment UI/flow** : deep link `coligo://`
  (Android + iOS) + bouton « Payer » (booking `accepted`, sender) +
  create-checkout-session `platform:'mobile'` + ouverture Checkout (`url_launcher`)
  + confirm au retour + refresh booking/wallet + gestion cancel/échec.
  **Sans SDK Stripe.**
- **PHASE 84-C — QA paiement / sécurité mobile** : parcours accepted→paid,
  double paiement bloqué, paiement d'autrui bloqué, retour cancel/échec, deep
  link, non-régression.
- **PHASE 84-F — Mobile money Afrique** (séparée, ultérieure) : Orange/MTN/Wave…
  intégration dédiée (fort impact architecture) — **hors MVP**.

## 10. Prochaine phase précise

**PHASE 84-B — Mobile payment (Stripe Checkout hébergé + deep link)** : aucune
modification backend/web/admin ; réutilisation stricte de
`create-checkout-session` (`platform:'mobile'`) + `confirm-checkout-session` +
retour `coligo://payment/success`.

---

## Qualité (cette phase — aucun code modifié)

| Contrôle | Résultat |
|---|---|
| `flutter analyze` | ✅ 0 erreur / 0 warning |
| `flutter test` | ✅ 52/52 |

**Aucun code backend/web/admin/mobile modifié. Aucun paiement réel effectué.
Aucun secret touché (STRIPE_SECRET_KEY / .env / keystore non approchés). Rien
commité.**
