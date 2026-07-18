# ColiGo — PHASE 56 : Webhook Stripe + paiement mobile

**Date :** 2026-07-18
**Périmètre :** `apps/backend/api/src/modules/payments`, `apps/web/src/app/payments`,
`.env.example`. **`.env` réel intact.** **Aucune dépendance ajoutée.**
**Builds :** backend ✅ exit 0 · web ✅ exit 0.

---

## 1. Diagnostic initial

| Élément | État avant |
|---|---|
| Endpoint webhook | **présent** — `POST /payments/webhook` (`@SkipThrottle`) |
| Raw body | **OK** — `main.ts` a `rawBody: true` + `RawBodyRequest` + `request.rawBody` |
| Signature Stripe | **vérifiée** — `stripe.webhooks.constructEvent(rawBody, signature, secret)`, 400 si invalide |
| Events gérés | **seulement** `checkout.session.completed` |
| Idempotence | **OK** — `completePaidPayment` retourne tôt si déjà `PAID` |
| `success_url` / `cancel_url` | construites depuis `STRIPE_WEB_APP_URL`, **chemins codés en dur** `/bookings?payment=...` |
| Deep link mobile | **absent** |
| `confirm-checkout-session` | fonctionne (fallback retour web) |
| Risque mobile app fermée | réel : sans webhook, un paiement pouvait rester non confirmé |

**Conclusion :** le webhook était déjà solide (signature + idempotence). Les vrais
manques : **URLs non configurables**, **pas de deep link mobile**, **events
limités**, **webhook jamais testé au runtime**.

---

## 2. Modifications

### 2.1 Webhook — events élargis (`payments.service.ts`)

| Event | Traitement |
|---|---|
| `checkout.session.completed` | marque `paid` **si** Stripe confirme `payment_status: paid` (inchangé) |
| `checkout.session.async_payment_succeeded` | **ajouté** — même traitement idempotent |
| `checkout.session.async_payment_failed` | **ajouté** — marque `FAILED`, **sauf** si déjà `paid`/`released`/`refunded` (non destructif) |
| `payment_intent.payment_failed` | **ajouté** — accusé de réception journalisé, aucun effet |
| autre event signé | 200 `{ received, ignored }` — jamais de crash |

**Règles respectées :** aucun payout créé, aucun release, aucune règle de
commission/refund touchée. Le webhook **complète** `confirm-checkout-session`
(conservé comme fallback) ; il en devient la **source la plus fiable**
(`confirmedBy: 'stripe_webhook'`, `simulation: false`).

### 2.2 URLs de retour configurables + platform-aware

Nouvelle méthode `buildCheckoutReturnUrls(platform)` :

- **web** : `${STRIPE_WEB_APP_URL}${STRIPE_CHECKOUT_SUCCESS_PATH}` + `session_id`.
  Défaut = `/bookings?payment=success` → **comportement web inchangé**.
- **mobile** : `${MOBILE_APP_SCHEME}://payment/success?session_id={CHECKOUT_SESSION_ID}`
  et `${MOBILE_APP_SCHEME}://payment/cancel`.

`platform` remonte du contrôleur : `POST /payments/bookings/:id/initiate` et
`POST /payments/create-checkout-session` acceptent `{ platform?: 'web' | 'mobile' }`.
**Défaut `web`** → un client existant qui n'envoie rien reste web (rétrocompatible).

### 2.3 Raw body

**Aucune modification nécessaire** : `main.ts` a déjà `rawBody: true`. NestJS
peuple `request.rawBody` (Buffer non transformé) pour le webhook **tout en**
parsant le JSON pour les autres routes. Uploads KYC (multipart) non impactés.

### 2.4 `.env.example`

Ajouts (jamais dans `.env` réel) :

```
STRIPE_CHECKOUT_SUCCESS_PATH=/bookings?payment=success
STRIPE_CHECKOUT_CANCEL_PATH=/bookings?payment=cancelled
MOBILE_APP_SCHEME=coligo
```

+ commentaires sur `STRIPE_WEBHOOK_SECRET` (local `stripe listen` vs dashboard prod).

### 2.5 Web

Pages ajoutées (thème `auth-screen`, i18n FR/EN via `useLanguage`) :

- **`/payments/success`** : appelle `confirm-checkout-session` **en fallback
  uniquement**, ne **ré-initie jamais** le paiement (évite « Seul l'expéditeur
  peut initier ce paiement »). Affiche « confirmé » / « en cours » (le webhook
  finalisera) / « annulé ».
- **`/payments/cancel`** : message clair, aucun montant prélevé.

Ces pages sont **activables** en pointant `STRIPE_CHECKOUT_SUCCESS_PATH` vers
`/payments/success`. Par défaut, le retour web reste `/bookings` (inchangé).

---

## 3. Découverte importante — Stripe accepte les schémas custom

**Test direct (API Stripe test) :** une Checkout Session avec
`success_url=coligo://payment/success?session_id={CHECKOUT_SESSION_ID}` est
**ACCEPTÉE** par Stripe (`livemode: false`). Le deep link mobile fonctionne donc
**directement**, sans page HTTPS intermédiaire ni universal link obligatoire.

→ Simplifie fortement l'option A (Checkout WebView + deep link) pour le mobile.

---

## 4. Stratégie paiement mobile — décision recommandée

### Option A — Stripe Checkout (WebView / navigateur externe) + deep link
- ✅ **Backend déjà prêt** (`platform: mobile` → URLs `coligo://`), zéro code natif Stripe.
- ✅ Cohérent avec le web ; **webhook** sécurise la confirmation même app fermée.
- ✅ Schéma custom accepté par Stripe (vérifié).
- ⚠️ Exige : enregistrer le schéma `coligo://` (Android intent-filter / iOS
  `CFBundleURLTypes`), intercepter le retour, gérer le cas « app tuée » (le
  webhook a déjà confirmé → l'app relit `booking.paymentStatus`).

### Option B — PaymentSheet natif (`flutter_stripe`)
- ✅ Meilleure UX native, Apple/Google Pay.
- ❌ **Aucun endpoint PaymentIntent** aujourd'hui → **backend à écrire**.
- ❌ **Nouvelle dépendance** Flutter + clés publiques Stripe côté app.
- ⚠️ Webhook **toujours** nécessaire.

### ✅ Recommandation MVP : **Option A**

Le backend est prêt et vérifié, le webhook sécurise la confirmation, le deep link
fonctionne. **Option B** en itération 2 si l'UX de paiement devient un enjeu
commercial. **Aucun code Flutter écrit dans cette phase.**

---

## 5. Tests runtime exécutés

### ✅ Testés

| Test | Résultat |
|---|---|
| Webhook **sans signature** | **400** |
| Webhook **signature invalide** | **400** (rejet `constructEvent`) |
| **Secret exposé** dans la réponse d'erreur | ✅ **non** |
| Stripe accepte `coligo://` en success_url | ✅ **oui** (test direct) |
| `initiate` `platform: web` | success_url = `http://localhost:3000/bookings?payment=success&session_id=…` ✅ |
| `initiate` `platform: mobile` | success_url = `coligo://payment/success?session_id=…`, cancel = `coligo://payment/cancel`, `livemode: false` ✅ |
| `confirm-checkout-session` (fallback) | intact — `paid: false` sur session non payée, aucune régression ✅ |
| Pages `/payments/success` et `/payments/cancel` | **200** |
| Backward compat web (défaut) | ✅ URL historique inchangée |

### ⛔ NON testé runtime — Stripe CLI absente

**Le traitement effectif du webhook signé n'a PAS été testé** : `stripe`
(Stripe CLI) n'est pas installée. Je n'ai **pas** falsifié de webhook signé (une
signature valide exige la CLI ou un endpoint Stripe réel).

**Statut : webhook implémenté, garde-fous de signature vérifiés, mais
`checkout.session.completed` de bout en bout NON validé runtime.**

### Commandes pour valider le webhook (à exécuter par le fondateur)

```powershell
# 1. Installer Stripe CLI (https://docs.stripe.com/stripe-cli) puis :
stripe login   # compte test

# 2. Écouter et relayer vers le backend local — fournit un whsec_ de test :
stripe listen --forward-to http://localhost:4000/api/v1/payments/webhook
#   => affiche "Ready! Your webhook signing secret is whsec_xxx"

# 3. Démarrer le backend AVEC ce secret (variable temporaire, PAS dans .env réel) :
$env:STRIPE_WEBHOOK_SECRET = "whsec_xxx_de_stripe_listen"
pnpm --filter @coligo/backend-api start:dev

# 4. Payer une réservation acceptée dans le navigateur (carte 4242…),
#    OU rejouer un event :
stripe trigger checkout.session.completed
```

**À vérifier ensuite :** `payment.status = paid`, `metadata.confirmedBy =
stripe_webhook`, `simulation = false`, `booking.paymentStatus = paid`, et
**idempotence** en rejouant l'event (aucun double effet).

> ⚠️ Ne PAS marquer le webhook « validé runtime » tant que ce test n'est pas fait
> avec une vraie signature Stripe CLI.

---

## 6. Garde-fous — état

| Garde-fou | État |
|---|---|
| sans signature → 400 | ✅ testé |
| signature invalide → 400 | ✅ testé |
| event inconnu signé → 200 sans effet | ✅ par code (200 `ignored`) — 🧪 runtime |
| `completed` **unpaid** → pas de `paid` | ✅ par code (`if payment_status !== 'paid'`) — 🧪 runtime |
| `completed` **paid** → `paid` | 🧪 exige Stripe CLI |
| double webhook → idempotent | ✅ par code (`completePaidPayment` early-return) — 🧪 runtime |
| mauvais `paymentId`/`bookingId` → pas de crash | ✅ par code (`ignored`/404 contrôlé) |
| `async_payment_failed` sur paiement déjà réglé | ✅ non destructif (`already_settled`) |

---

## 7. Fichiers modifiés

- `apps/backend/api/src/modules/payments/payments.service.ts` (webhook events +
  `buildCheckoutReturnUrls` + `platform`).
- `apps/backend/api/src/modules/payments/payments.controller.ts` (`platform` dans
  initiate / create-checkout-session).
- `.env.example` (3 variables + commentaires).
- `apps/web/src/app/payments/success/page.tsx`, `…/cancel/page.tsx` (nouvelles).

**Non modifiés :** `main.ts` (raw body déjà OK), règles paiement/payout/refund,
bookings, `.env` réel, package.json, mobile, admin.

---

## 8. Sécurité

- ✅ Signature vérifiée via `STRIPE_WEBHOOK_SECRET` ; jamais exposé.
- ✅ Payload complet **non journalisé** (seuls id/type retournés).
- ✅ `paid` marqué **uniquement** si Stripe confirme `payment_status: paid`.
- ✅ Aucune donnée forcée en base, aucun `mark-paid`, `sk_test_` uniquement.

---

## 9. Impact

**Mobile :** contrat prêt — `initiate` accepte `platform: 'mobile'` → deep link
`coligo://payment/success`. À faire côté Flutter : enregistrer le schéma,
intercepter le retour, s'appuyer sur `booking.paymentStatus` (confirmé par
webhook). Détails dans `mobile-api-contract.md`.

**Production :** le webhook devient la source fiable de confirmation (app fermée
gérée). Reste **bloquant tant que non testé avec Stripe CLI / endpoint prod**
(P-1). Configurer `STRIPE_WEBHOOK_SECRET` + `STRIPE_WEB_APP_URL` réels.

---

## 10. Limites restantes

- ⛔ **Webhook non validé runtime** (Stripe CLI absente) — §5.
- Deep link mobile : le schéma custom fonctionne côté Stripe, mais
  l'enregistrement OS + interception restent à faire côté Flutter (hors phase).
- `success_url` web par défaut toujours `/bookings` : les pages
  `/payments/success|cancel` existent mais ne sont actives que si l'env pointe
  dessus (choix pour ne rien casser).
