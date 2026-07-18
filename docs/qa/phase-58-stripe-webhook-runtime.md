# ColiGo — PHASE 58 : validation runtime du webhook Stripe (Stripe CLI)

**Date :** 2026-07-18
**Nature :** validation runtime réelle avec Stripe CLI + **1 correctif de
robustesse webhook**. **Aucun `mark-paid`, aucune simulation, aucune écriture
directe en base.**
**Builds :** backend ✅ · web ✅ · admin ✅.

---

## 1. Environnement de test

| Élément | Valeur |
|---|---|
| Stripe CLI | **présente**, v1.42.14 (package `@stripe/cli`) — via `stripe.cmd` |
| `STRIPE_SECRET_KEY` | `sk_test_…` ✅ · **aucun `sk_live`** |
| Endpoint forwardé | `localhost:4000/api/v1/payments/webhook` |
| `STRIPE_WEBHOOK_SECRET` | **temporaire** `whsec_d63f…` (fourni par `stripe listen`), chargé en **variable de session uniquement**, **jamais dans `.env`** |
| Raw body | OK (`main.ts` `rawBody: true`, inchangé) |

Après le test, `stripe listen` et le backend « secret temporaire » ont été
arrêtés, et le backend redémarré avec le **secret `.env` réel** (environnement
restauré).

---

## 2. Correctif de robustesse (vrai bug webhook découvert)

**Symptôme observé au runtime :** un `checkout.session.completed` signé **sans
metadata ColiGo** (event de test `stripe trigger`, autre intégration, session
orpheline) renvoyait **HTTP 400** → Stripe **retenterait indéfiniment**.

**Cause :** `handleCheckoutSessionCompleted` levait `BadRequestException` /
`NotFoundException` quand `bookingId`, le booking ou le paiement étaient absents.

**Correctif** (`payments.service.ts`, `handleCheckoutSessionCompleted`) : ces 3
cas renvoient désormais **200** `{ received: true, ignored: true, reason }`
(`no_coligo_booking` / `booking_not_found` / `payment_not_found`). Aucune donnée
modifiée. Méthode appelée **uniquement** par le webhook (vérifié) → aucun impact
sur `confirm-checkout-session`.

**Vérifié après correctif :** `stripe trigger checkout.session.completed` →
**201** (au lieu de 400).

---

## 3. Garde-fous webhook — testés runtime ✅

| Test | Résultat |
|---|---|
| Webhook **sans signature** | **400** |
| Webhook **signature invalide** | **400** |
| Secret exposé dans la réponse | ✅ **non** |
| Events signés non gérés (`product.created`, `charge.succeeded`, `payment_intent.succeeded`, `charge.updated`) | **201** reçus + **ignorés** (signature vérifiée) |
| `checkout.session.completed` sans ref ColiGo | **201 ignored** (après correctif) |

La signature est **réellement vérifiée** : tous les events passent
`constructEvent` avec le secret temporaire (sinon 400 signature).

---

## 4. Test principal — paiement ColiGo confirmé par le WEBHOOK seul ✅

**Méthode d'isolation :** initiation en **`platform: mobile`** → `success_url =
coligo://payment/success`. Après paiement, Chrome **n'ouvre pas** le deep link →
**`confirm-checkout-session` n'est jamais appelé** → **seul le webhook** peut
confirmer.

| Élément | Valeur |
|---|---|
| Réservation QA | `15540001-acbe-4036-b198-f68f4b7cfbb0` (18,99 $) |
| Paiement | `d229c38b-bf62-47d2-8b67-ea4704a62160` |
| PaymentIntent Stripe | `pi_3TuWO5Iv3VRB9wTB1vYg7gyB` |
| Session Stripe | `complete` / `payment_status: paid` / `livemode: false` |

**Résultat (aucun `confirm-checkout-session` appelé au préalable) :**

| Champ | Avant | Après webhook |
|---|---|---|
| `payment.status` | `requires_action` | **`paid`** ✅ |
| `booking.paymentStatus` | `pending` | **`paid`** ✅ |
| `metadata.confirmedBy` | — | **`stripe_webhook`** ✅ |
| `metadata.simulation` | — | **`false`** ✅ |
| `providerPaymentIntentId` | — | **`pi_3TuWO5…`** ✅ |
| Payout créé | 0 | **0** ✅ |

Log `stripe listen` : `checkout.session.completed [evt_1TuWO6…]` → **201**.

➡️ **Le webhook signé, à lui seul, marque le paiement ColiGo `paid`**, sans
dépendre du retour navigateur. C'est l'objectif central de la PHASE 58.

---

## 5. Idempotence ✅

`stripe events resend` cible un endpoint enregistré (incompatible avec
`stripe listen`). L'idempotence a donc été prouvée via le **chemin partagé
`completePaidPayment`** (garde `if (status === PAID) return`), utilisé **à la fois**
par le webhook et par `confirm-checkout-session` :

Après confirmation par le webhook, appel de `confirm-checkout-session` (fallback) :

| Vérification | Résultat |
|---|---|
| `paid` | `true` (idempotent) |
| `confirmedBy` | **reste `stripe_webhook`** (non ré-écrasé) → la complétion n'a pas été rejouée |
| `payment.status` | `paid` (unique) |
| Payouts | **0** (aucun double) |
| Notifications `payment` | **1** (aucun double) |

De plus, lors du paiement réel, Stripe a livré **plusieurs** events
(`charge.succeeded`, `payment_intent.succeeded`, `checkout.session.completed`) :
un **seul** a agi (1 notification, 1 `updatedAt`). Une double livraison du même
event retomberait sur le même garde-fou.

---

## 6. Non-régression ✅

| Vérification | Résultat |
|---|---|
| `confirm-checkout-session` fallback | ✅ fonctionne, idempotent |
| Le webhook **ne libère PAS** au voyageur | ✅ `booking.status = accepted` (pas `released`) |
| Aucun payout créé au paiement | ✅ 0 |
| Release reste séparé | ✅ (non déclenché) |
| `travelerPayoutUsd` intact | ✅ `11,90` (inchangé) |
| Refund / partial refund / BUG-12 | ✅ code non touché |
| Emails réels | **0** · paiements `simulation` du jour | **0** |

---

## 7. Commandes exactes pour reproduire

```powershell
# 1. Secret webhook local (n'écrit rien dans .env) :
$sk = "<sk_test_...>"   # depuis apps/backend/api/.env
stripe listen --print-secret --api-key $sk        # => whsec_...

# 2. Backend avec le secret temporaire (variable de session UNIQUEMENT) :
$env:STRIPE_WEBHOOK_SECRET = "whsec_..."
# (charger le reste du .env puis) node apps/backend/api/dist/main.js
#   ou pnpm --filter @coligo/backend-api start:dev

# 3. Forwarder les events vers le webhook local (laisser tourner) :
stripe listen --api-key $sk --forward-to localhost:4000/api/v1/payments/webhook

# 4a. Test garde-fous / event orphelin :
stripe trigger checkout.session.completed --api-key $sk   # => 201 ignored

# 4b. Test réel : payer une réservation ColiGo acceptée (carte 4242…),
#     de préférence initiée en platform=mobile pour isoler le webhook.
#     Vérifier : payment.status=paid, confirmedBy=stripe_webhook, simulation=false.
```

> ⚠️ Ne **jamais** committer le `whsec_` ni l'écrire dans `.env` réel. En prod :
> secret du endpoint webhook du dashboard Stripe.

---

## 8. Statut

✅ **Webhook Stripe VALIDÉ RUNTIME.**
- Paiement ColiGo marqué `paid` **par le webhook seul** : **OUI**.
- Signature vérifiée sur events signés réels : **OUI**.
- Fallback `confirm-checkout-session` toujours OK et idempotent : **OUI**.
- Idempotence (pas de double paid/payout/notification) : **OUI**.
- Robustesse events orphelins : **corrigée** (201 ignored).

## 9. Limites / restes

- **Idempotence par re-livraison directe du même event** non exécutée
  (`stripe listen` ne supporte pas `events resend`) — prouvée par le garde-fou
  partagé `completePaidPayment` + livraison unique observée.
- `async_payment_succeeded/failed`, `payment_intent.payment_failed` : gérés par
  code (PHASE 56), non re-déclenchés spécifiquement ici (events peu simulables
  via `trigger` sans configuration paiement asynchrone).
- Production : configurer `STRIPE_WEBHOOK_SECRET` + endpoint public réels ; le
  webhook devient la source de vérité (retour navigateur facultatif).

## 10. Données QA créées (à purger)

Réservation `15540001` (`accepted` / `paid`, non livrée), paiement `d229c38b`
(vrai Stripe test, `paid` via webhook, PaymentIntent `pi_3TuWO5…`), trajet/colis
QA 58. À purger avec les autres données `@coligo.test`.

## 11. Prochaine étape recommandée

Le cycle paiement est **entièrement validé** (paiement, webhook signé, release,
payout, refund complet/partiel, litiges, BUG-11, BUG-12). Reste avant staging :
**purge des données QA + compte admin QA**, puis démarrage Flutter sur le contrat
backend prêt.
