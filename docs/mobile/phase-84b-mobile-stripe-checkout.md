# PHASE 84-B — Paiement mobile Stripe Checkout (hébergé + deep link)

**Date :** 2026-07-21 · **Base :** commit `90d4149`. **Nature :** paiement mobile
(features/payments + booking detail + deep link Android/iOS + tests). **Aucun
backend/web/admin touché, aucun endpoint inventé, aucun paiement réel, aucune
clé Stripe, aucun secret, rien commité.**

## Endpoints utilisés (contrat existant, inchangé)

- `POST /payments/create-checkout-session` — corps **strict**
  `{ bookingId, platform: 'mobile' }` → `{ payment, checkout:{ sessionId, url }|null, paid }`.
- `POST /payments/confirm-checkout-session` — corps `{ sessionId }` →
  `{ paid, bookingId, paymentStatus, message }`.
- `GET /bookings/:id`, `GET /payments/me/wallet` (rafraîchissement).

Aucun endpoint créé/modifié. **Le webhook Stripe signé reste la source de
vérité** ; `confirm-checkout-session` ne fait que synchroniser l'app plus vite.

## Dépendance ajoutée

| Package | Rôle | Justification |
|---|---|---|
| `app_links: ^6.3.0` | réception des deep links `coligo://payment/...` | package standard/léger/maintenu ; **aucun SDK Stripe mobile** ; `url_launcher` (déjà présent) ouvre le Checkout |

`pubspec.lock` mis à jour.

## Deep link configuré

- **Android** (`AndroidManifest.xml`) : `intent-filter` VIEW/DEFAULT/BROWSABLE sur
  `scheme=coligo host=payment` + `flutter_deeplinking_enabled=false` (routage
  délégué **exclusivement** à `app_links`, aucun conflit avec go_router).
- **iOS** (`Info.plist`) : `CFBundleURLTypes` avec le scheme `coligo`.
- Retours backend : `coligo://payment/success?session_id=...` et
  `coligo://payment/cancel`.

## Flux de paiement mobile

1. Sur le **détail réservation**, l'expéditeur d'une réservation **acceptée et
   non payée** voit **« Payer maintenant »**.
2. Clic → `POST /payments/create-checkout-session { bookingId, platform:'mobile' }`.
   - `paid=true` (déjà payé) → message + refresh, pas d'ouverture.
   - sinon → ouverture de `checkout.url` (**Stripe Checkout hébergé**) via
     `url_launcher` (navigateur externe). **Aucune saisie de carte dans l'app.**
3. L'utilisateur paie sur Stripe ; retour via deep link
   `coligo://payment/success?session_id=…`.
4. `PaymentDeepLinkListener` (enveloppe la coquille via `router.dart`) capte le
   lien → `POST /payments/confirm-checkout-session { sessionId }` → **invalide**
   `bookingDetailProvider`, `myBookingsProvider`, `walletProvider` → message clair.
5. `coligo://payment/cancel` → message d'annulation ; lien sans `session_id` →
   message d'erreur, **aucun crash**.

## Conditions d'affichage du bouton « Payer »

Visible **uniquement si** : utilisateur courant = **expéditeur** (`senderId`) **et**
`status == accepted` **et** `paymentStatus ∈ { unpaid, pending, null }`.
**Jamais** pour le voyageur, ni pour une réservation non acceptée, ni déjà payée
(`paid`/`released`/`refunded`/`failed`). Aligné sur le garde-fou backend
`validateBookingPayable`.

## Sécurité

- **Aucune donnée de carte** manipulée dans l'app (Stripe Checkout gère la
  saisie, PCI côté Stripe) ; **aucune clé Stripe** embarquée.
- **Aucun montant** calculé côté client ; le serveur reste la source de vérité.
- **Anti double-tap** : garde `if (_loading) return` + bouton désactivé pendant
  le chargement.
- **Confirmation idempotente** : sessions déjà traitées ignorées ;
  double confirmation impossible.
- Erreurs backend affichées proprement (`ApiException`, jamais de brut) ; URL
  Checkout manquante/invalide gérée ; deep link sans `session_id` géré sans crash.
- Aucun log de données sensibles (URL/sessionId non journalisés).

## Robustesse vérifiée

- Double tap → un seul checkout. Erreur backend → message clair. URL manquante →
  message clair. Deep link invalide → pas de crash. Session confirmée → refresh
  réservation + portefeuille. `paid` déjà vrai → chemin « déjà payé ».

## Fichiers créés / modifiés

**Créés :**
- `lib/features/payments/payment_service.dart` — service + modèles + `paymentServiceProvider` + `PaymentDeepLink.parse`.
- `lib/features/payments/payment_deep_link_listener.dart` — écoute deep links + confirm.
- `test/payment_service_test.dart`, `test/payment_widget_test.dart`.

**Modifiés :**
- `lib/app/router.dart` — enveloppe la coquille par `PaymentDeepLinkListener`.
- `lib/features/bookings/booking_detail_screen.dart` — bouton « Payer maintenant ».
- `android/app/src/main/AndroidManifest.xml` — intent-filter `coligo://` + deeplinking désactivé.
- `ios/Runner/Info.plist` — `CFBundleURLTypes` scheme `coligo`.
- `pubspec.yaml` / `pubspec.lock` — `app_links`.

## Tests effectués

| Test | Vérifie |
|---|---|
| `payment_service_test` | create → `/create-checkout-session` (platform mobile) ; déjà payé (paid=true) ; checkout invalide (url nulle) ; confirm → `/confirm-checkout-session {sessionId}` ; `PaymentDeepLink.parse` (success/invalid/cancel/none) |
| `payment_widget_test` | bouton visible (sender+accepted+unpaid) ; absent si non accepté ; absent si payé ; absent pour le voyageur ; **double tap → 1 seul checkout** |

| Commande | Résultat |
|---|---|
| `flutter pub get` | ✅ OK |
| `flutter analyze` | ✅ 0 erreur / 0 warning |
| `flutter test` | ✅ 65/65 (52 + 13 paiement) |
| `flutter build apk --debug` (dart-define locaux) | ✅ OK |
| `flutter build appbundle --release` (`.invalid`, keystore locale) | ✅ OK (technique, non publiable) |

## Limites restantes

- Rendu réel du parcours (ouverture Checkout, retour deep link) **non testé sur
  device** (`app_links` / `url_launcher` ne s'exécutent pas en widget test) → QA
  device requise (PHASE 84-C).
- En production, exiger **HTTPS** + domaine réel + `MOBILE_APP_SCHEME=coligo`
  côté backend (déjà le défaut).
- `flutter build ipa` (iOS) à valider sur macOS/Xcode (scheme + retour deep link).
- Pas de mobile money / PayPal (phase 84-F séparée).

## Prochaine phase recommandée

**PHASE 84-C — QA paiement / sécurité mobile (device réel)** : parcours
accepted→paid complet, retour deep link success/cancel, double paiement bloqué,
paiement d'autrui bloqué, session expirée, non-régression.
