# PHASE 84-C — QA sécurité & robustesse du paiement mobile

**Date :** 2026-07-21 · **Base :** commit `3597135`. **Nature :** QA sécurité
paiement + renforcement des tests (test-only). Aucun backend/web/admin, aucun
endpoint/contrat modifié, aucun paiement réel, aucun secret, rien commité.

## Fichiers audités

`payment_service.dart`, `payment_deep_link_listener.dart`,
`booking_detail_screen.dart`, `booking_service.dart`, `app/router.dart`,
`payment_service_test.dart`, `payment_widget_test.dart`, `AndroidManifest.xml`,
`ios/Runner/Info.plist`, `pubspec.yaml/lock`.

## Points QA vérifiés

| Point | État |
|---|---|
| Bouton payer visible **uniquement** pour l'expéditeur | ✅ |
| Bouton visible **uniquement** si `accepted` + payable | ✅ |
| Bouton absent si déjà payé | ✅ |
| Bouton absent pour le voyageur | ✅ |
| Double tap impossible pendant loading | ✅ (`if (_loading) return` + bouton désactivé) |
| `create-checkout-session` appelé **une seule** fois | ✅ (testé) |
| `platform:'mobile'` envoyé | ✅ (payload strict `{bookingId, platform}`) |
| URL Checkout manquante/invalide gérée | ✅ message clair |
| Échec ouverture `url_launcher` géré | ✅ (`launchUrl` false → message clair) |
| Deep link success + `session_id` → confirm | ✅ (`parse` → success → confirm) |
| Deep link success **sans** `session_id` → pas de crash | ✅ (`invalid` + message) |
| Deep link `cancel` → message clair | ✅ |
| Deep link inconnu → ignoré sans crash | ✅ (`none`) |
| Erreur `confirm-checkout-session` affichée | ✅ (`ApiException`, message propre) |
| Refresh booking après confirmation | ✅ (`invalidate bookingDetailProvider`) |
| Refresh wallet après confirmation | ✅ (`invalidate walletProvider`) |
| Aucun secret Stripe dans le code | ✅ (scan `grep` : aucun) |
| Aucun log sensible | ✅ (aucun `print`/`log` dans payments/bookings) |
| `session_id`/URL jamais affichés à l'utilisateur | ✅ (messages génériques) |
| Aucune donnée sensible dans les tests | ✅ (faux services, ids factices) |

## Corrections effectuées

**Aucune correction de code applicatif nécessaire** : le flux (84-B) est déjà
conforme (double-tap protégé, deep links robustes, erreurs propres, refresh,
aucun secret/log sensible, aucune donnée carte dans l'app).

Interventions **test-only** (renforcement de couverture) — voir plus bas.

## Conditions du bouton « Payer » (confirmées)

Visible **uniquement si** : utilisateur courant = **expéditeur** (`senderId`) **et**
`status == accepted` **et** `paymentStatus ∈ { unpaid, pending, null }`.
Jamais pour le voyageur, ni pour une réservation non acceptée, ni déjà payée
(`paid`/`released`/`refunded`/`failed`). Aligné sur `validateBookingPayable`
côté backend.

## Deep links confirmés

- **Android** : `intent-filter` `scheme=coligo host=payment` +
  `flutter_deeplinking_enabled=false` (routage délégué à `app_links`).
- **iOS** : `CFBundleURLTypes` scheme `coligo`.
- Parsés par `PaymentDeepLink.parse` (pur, testé) : `success` (avec `sessionId`),
  `invalid` (sans `session_id`), `cancel`, `none` (lien étranger).

## Sécurité / confidentialité

- **Aucune donnée de carte** dans l'app (Stripe Checkout hébergé, PCI Stripe).
- **Aucune clé Stripe** embarquée ; **webhook signé = source de vérité** ;
  `confirm-checkout-session` ne fait que synchroniser.
- **Aucun montant** calculé côté client (serveur = vérité).
- Anti double-tap + confirmation **idempotente** (`_handledSessions`, `_busy`).
- Erreurs backend affichées via `ApiException` (message propre, jamais de brut) ;
  `session_id`/URL **non journalisés ni affichés**.
- Tests : faux services / faux `ApiClient`, aucun paiement réel, aucun appel
  Stripe, aucune donnée sensible.

## Tests ajoutés / renforcés

- `payment_service_test.dart` : + `createCheckoutSession` **erreur backend →
  ApiException** ; + `confirmCheckoutSession` **erreur backend → ApiException**.
- `payment_widget_test.dart` : + bouton visible **pending** ; + bouton visible
  **paymentStatus null** ; + **erreur backend au paiement → message clair, pas de
  crash** ; + **URL Checkout manquante → message clair**.
- Couverture totale paiement : payload `{bookingId, platform:'mobile'}`, déjà
  payé, URL invalide, erreurs create/confirm, `PaymentDeepLink.parse`
  (success/invalid/cancel/none), visibilité (sender/accepted/pending/null,
  absent traveler/non-accepté/payé), double-tap, chemins d'erreur.

## Limites restantes

- Parcours **end-to-end réel** (ouverture Checkout, retour deep link) **non testé
  sur device** (`app_links`/`url_launcher` ne s'exécutent pas en widget test) → QA
  device requise.
- Sur un `confirm` en échec transitoire, la même session n'est pas re-tentée
  automatiquement (marquée traitée) ; le **webhook** finalise côté serveur et
  l'utilisateur peut rafraîchir la réservation. Acceptable.
- iOS : retour deep link à valider sur macOS/Xcode.
- Pas de mobile money / PayPal (phase séparée 84-F).

## Prochaine phase recommandée

**PHASE 85 — Notifications / tracking mobile** (ou **QA device paiement** avant),
le paiement mobile étant désormais fonctionnel et sécurisé.

## Qualité (cette phase)

| Contrôle | Résultat |
|---|---|
| `flutter pub get` | ✅ OK |
| `flutter analyze` | ✅ 0 erreur / 0 warning |
| `flutter test` | ✅ 71/71 (stable, 2 runs) |
| `flutter build apk --debug` | ✅ OK |
| `flutter build appbundle --release` (`.invalid`, keystore locale) | ✅ OK (technique, non publiable) |

**Aucun code backend/web/admin touché, aucun paiement réel, aucun secret, rien
commité.**
