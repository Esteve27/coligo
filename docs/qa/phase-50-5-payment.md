# ColiGo — PHASE 50-5 : validation du paiement Stripe test + cycle financier

**Date :** 2026-07-16
**Objectif :** valider le cycle financier complet en environnement local/test.
**Nature :** QA runtime. **Aucun code modifié.**
**Rapport de session :** [`manual-qa-run.md`](./manual-qa-run.md) §14

---

## 🟠 Résultat en une phrase

**Le paiement n'a PAS été complété** : Stripe Checkout est une **page web hébergée
par Stripe**, sa complétion exige un **navigateur** — impossible en ligne de
commande. **Tout ce qui précède l'encaissement est validé**, tout ce qui en
dépend reste **non testé**.

> **Aucun statut `PAID` n'a été inventé. Aucun payout `PAID` n'a été créé.
> Aucune écriture directe en base. Aucun contournement de Stripe.**

> ## ✅ DÉBLOQUÉ EN PHASE 52-2 (2026-07-17)
>
> Le paiement a été **complété dans un navigateur** par l'utilisateur sur cette
> même session (`cs_test_a16QFd…`). Stripe confirme `payment_status: paid`,
> `livemode: false`. **Le cycle financier complet est désormais validé**
> (paiement → livraison → release → payout `PAYABLE → PROCESSING → PAID`).
>
> ➡️ Voir [`phase-52-2-financial-cycle.md`](./phase-52-2-financial-cycle.md).
> Les sections ci-dessous décrivent l'**état au 16/07**, conservées comme trace
> du diagnostic. **Restent non testés :** refund, partial refund, litige
> financier (réservation payée séparée requise) et webhook (Stripe CLI absente).

---

## 1. Environnement paiement ✅ vérifié

| Élément | Valeur | Verdict |
|---|---|---|
| `STRIPE_SECRET_KEY` | commence par **`sk_test_`** | ✅ mode test |
| Clés `sk_live` | **0 occurrence** (`.env` backend **et** racine) | ✅ aucun live |
| `STRIPE_WEBHOOK_SECRET` | valeur personnalisée présente (≠ placeholder) | ✅ |
| Stripe CLI | **non installé** | ⛔ `stripe listen` impossible |
| `/api/v1/health` | **200** | ✅ |
| Connectivité API Stripe | testée en lecture | ✅ |

## 2. Réservation de test — ✅ créée proprement

Comptes QA locaux de la PHASE 50-3 (mot de passe de test `QaPhase50!2026`).

| Élément | Valeur |
|---|---|
| Sender | `qa-sender-phase50@coligo.test` |
| Traveler | `qa-traveler-phase50@coligo.test` — **KYC `approved`**, `isKycVerified: true` |
| Trajet | `dc1253e7-096c-4de9-a3a9-1561255cd95a` — Montreal→Paris, 30 kg, 7 $/kg |
| Colis | `dab8d42f-ec8e-4600-82bd-ceabaa21086e` — 3 kg |
| **Booking** | **`838fad3a-5e56-4d63-82c6-790031c3b878`** |

| Étape | Résultat |
|---|---|
| `POST /bookings` | **201** ✅ |
| Statut initial | `pending` / `unpaid` ✅ |
| `PATCH /bookings/:id` `accepted` par le **voyageur** | **200** ✅ |
| Montants (calculés backend) | `priceUsd` **25,99** = 3 kg × 7 $ (**21**) + **4,99** fixe · commission **3,15** (15 % de 21) · payout voyageur **17,85** ✅ |

## 3. Initiation du paiement — ✅ testé OK

`POST /payments/bookings/838fad3a-…/initiate` → **201**

| Champ | Valeur |
|---|---|
| `paymentId` | **`03d1bcdb-f2b5-4971-ba87-ca096918bd3b`** |
| `payment.status` | **`requires_action`** ✅ |
| `booking.paymentStatus` | **`pending`** ✅ (pas `paid`) |
| `metadata.mode` | `stripe_test` · `stripeReady: true` |
| `stripeCheckoutSessionId` | **`cs_test_a16QFd20DqqWC0jpvOBYikhKXoV1732EqOnbCBFCnJ5G96wZNrACXdkYm9`** |
| Secrets exposés | ✅ **aucun** (`sk_`/`whsec_` absents des réponses) |

### Vérification directe chez Stripe (API test, lecture seule) ✅

```
livemode       = False        <-- mode TEST : aucun argent réel
status         = open
payment_status = unpaid       <-- AUCUN paiement effectué
amount_total   = 2599 USD (cents)   == booking.priceUsd (25,99 $) ✅
expires_at     = 2026-07-17T07:48:50
```

**Métadonnées Stripe ✅** (point de la checklist QA enfin validé) :

```json
{"bookingId":"838fad3a-…","paymentId":"03d1bcdb-…","senderId":"e591524c-…",
 "travelerId":"47d7ff63-…","senderTotalUsd":"25.99","platformFeeUsd":"8.14",
 "platformFixedFeeUsd":"4.99","platformCommissionUsd":"3.15",
 "travelerPayoutUsd":"17.85","currency":"usd","source":"coligo"}
```

Commission, frais fixes et part voyageur sont **bien transmis à Stripe**.

### Wallets AVANT paiement ✅

```
sender   : {totalTransactions:0, totalGrossUsd:0, releasedUsd:0, availableUsd:0}
traveler : {totalTransactions:1, totalGrossUsd:18.99, releasedUsd:0,
            inactiveUsd:11.9, availableUsd:0}      (réservation QA 50-4)
```

`availableUsd: 0` et `releasedUsd: 0` — **rien n'est présenté comme versé** ✅

## 4. Complétion du paiement — ⛔ **NON TESTÉE — action manuelle requise**

**Pourquoi c'est impossible ici, techniquement :** Stripe Checkout est une **page
hébergée par Stripe**. Stripe **ne fournit aucune API** permettant de « compléter »
une Checkout Session : il faut saisir la carte sur leur page. Il n'existe donc
**aucun moyen honnête** de finaliser ce paiement sans navigateur.

**Ce qui a été explicitement écarté** (et pourquoi) :

| Contournement possible | Écarté parce que |
|---|---|
| `PATCH /payments/:id/mark-paid` | Écrit `simulation: true, mode: 'manual_test'` → **contourne Stripe** et créerait un **faux `PAID`**. *(De plus cet endpoint est cassé — voir BUG-10.)* |
| `UPDATE payments SET status='paid'` en base | **Faux `PAID`** — interdit |
| Forger un webhook signé `checkout.session.completed` | Le paiement **n'existerait pas** chez Stripe → **faux `PAID`** |
| `stripe trigger` (Stripe CLI) | CLI non installée **et** génèrerait un événement sur une **autre** session |

➡️ **Conclusion : arrêt honnête à cette sous-étape.**

### ✅ Étapes exactes à réaliser manuellement (5 minutes)

> ⚠️ **La session expire le 2026-07-17 vers 07:48.** Passé ce délai, rejouer
> l'étape 3 (`initiate`) pour obtenir une nouvelle URL.

**Option A — parcours réel complet (recommandée).** Le web confirme
automatiquement au retour (`apps/web/src/app/bookings/page.tsx:812-820` appelle
`confirm-checkout-session`).

1. Ouvrir **http://localhost:3000** et se connecter :
   - email `qa-sender-phase50@coligo.test`
   - mot de passe `QaPhase50!2026`
2. Aller sur **Mes réservations**, trouver la réservation **Montreal → Paris,
   3 kg, 25,99 $** et cliquer sur **Payer**.
3. Sur la page Stripe, payer avec une **carte de test** :

   | Carte | Comportement |
   |---|---|
   | **`4242 4242 4242 4242`** | ✓ **paiement réussi** (à utiliser) |
   | `4000 0025 0000 3155` | ⚠️ demande une authentification 3-D Secure |
   | `4000 0000 0000 9995` | ✗ refus « fonds insuffisants » |
   | `4000 0000 0000 0002` | ✗ refus générique |

   **Date d'expiration :** n'importe quelle date **future** (ex. `12/34`) ·
   **CVC :** 3 chiffres au hasard (ex. `123`) · **Code postal :** ex. `H2X 1Y4`.

   > 🚫 **Jamais de vraie carte bancaire.** Ces numéros ne fonctionnent qu'en mode
   > test. Référence : https://docs.stripe.com/testing.md
4. Stripe redirige vers
   `http://localhost:3000/bookings?payment=success&session_id=cs_test_…` :
   **le web appelle `confirm-checkout-session` tout seul.**

**Option B — URL directe** (si le bouton « Payer » est introuvable) : ouvrir
l'URL Checkout renvoyée par `initiate` (`metadata.stripeCheckoutUrl`), payer,
puis confirmer manuellement :

```bash
curl -X POST http://localhost:4000/api/v1/payments/confirm-checkout-session \
  -H "Authorization: Bearer <TOKEN_SENDER>" -H "Content-Type: application/json" \
  -d '{"sessionId":"cs_test_a16QFd20DqqWC0jpvOBYikhKXoV1732EqOnbCBFCnJ5G96wZNrACXdkYm9"}'
```

### À vérifier immédiatement après le paiement

```bash
# 1) Le paiement est-il réellement PAID chez Stripe ET côté ColiGo ?
curl -s http://localhost:4000/api/v1/payments/03d1bcdb-f2b5-4971-ba87-ca096918bd3b \
  -H "Authorization: Bearer <TOKEN_SENDER>"      # attendu: status = paid

# 2) La réservation suit-elle ?
curl -s http://localhost:4000/api/v1/bookings/838fad3a-5e56-4d63-82c6-790031c3b878 \
  -H "Authorization: Bearer <TOKEN_SENDER>"      # attendu: paymentStatus = paid

# 3) Wallet voyageur : le montant doit apparaître SANS être "versé"
curl -s http://localhost:4000/api/v1/payments/me/wallet \
  -H "Authorization: Bearer <TOKEN_TRAVELER>"    # attendu: releasedUsd = 0, availableUsd = 0

# 4) Emails : doivent rester "skipped" (mode console)
curl -s http://localhost:4000/api/v1/emails/admin/logs -H "Authorization: Bearer <TOKEN_ADMIN>"
```

**Points de vigilance :** `payment.status = paid` · `booking.paymentStatus = paid`
· `metadata.simulation = false` et `confirmedBy = 'success_return'` (preuve d'un
**vrai** paiement Stripe, pas d'une simulation) · **aucun** payout créé
automatiquement · wallet voyageur **sans** montant « versé ».

## 5. Webhook Stripe — ⛔ non testable en local

`POST /payments/webhook` exige une **signature Stripe valide**. En local, deux
options — **aucune disponible ici** :

- **Stripe CLI** (`stripe listen --forward-to localhost:4000/api/v1/payments/webhook`)
  → **non installée**.
- **Endpoint public** (tunnel) → hors périmètre.

**Aucun webhook n'a donc été reçu ni simulé.** Le chemin de confirmation testable
reste `confirm-checkout-session` (celui qu'utilise le web).

> **Note :** `confirm-checkout-session` **interroge Stripe** et ne marque payé que
> si Stripe répond `payment_status: 'paid'` — le webhook n'est donc pas
> indispensable au parcours web nominal, mais il le serait en production pour les
> paiements asynchrones.

## 6. Garde-fous financiers — ✅ **tous vérifiés** (paiement non encaissé)

C'est le résultat le plus important de cette phase : **rien ne fuit avant
l'encaissement.**

| Action tentée | Code | Message |
|---|---|---|
| `confirm-checkout-session` **avant** paiement | **201** `paid: false` | « Le paiement Stripe n'est pas encore confirmé. » — **ne marque PAS payé** ✅ |
| `POST /payouts/bookings/:id/prepare` (admin) | **400** | « Le payout ne peut être préparé que pour un paiement au statut PAID. Statut actuel : pending » ✅ |
| `PATCH /payments/bookings/:id/refund` | **400** | « Cette réservation n'est pas payée. Aucun remboursement Stripe n'est nécessaire. » ✅ |
| `PATCH /payments/bookings/:id/release` (admin) | **400** | « Le paiement ne peut être libéré qu'après livraison confirmée. Statut actuel : accepted » ✅ |
| `PATCH /bookings/:id/confirm-pickup` (voyageur) | **400** | « La remise du colis ne peut pas être confirmée tant que le paiement n'est pas validé. » ✅ |
| `confirm-checkout-session` par un **non-payeur** | **403** | ✅ |
| `booking.paymentStatus` après toutes ces tentatives | `pending` | **inchangé** ✅ |
| `payout_transactions` créés | **0** (2 préexistants) | ✅ |

> **Découverte importante :** le **paiement conditionne tout le cycle de
> livraison**. `confirm-pickup` est refusé tant que le paiement n'est pas validé —
> donc `pickup → in_transit → delivered → release` est **entièrement verrouillé**
> derrière l'encaissement. La chaîne est cohérente : impossible de simuler une
> livraison pour déclencher un versement.

## 7. Non testé — dépend strictement de l'encaissement

| Domaine | Raison |
|---|---|
| `payment.status = paid` | ⛔ exige la complétion navigateur |
| `booking.paymentStatus = paid` | ⛔ idem |
| Wallet **après** paiement | ⛔ idem |
| Payout `PAYABLE → PROCESSING → PAID` | ⛔ exige `PAID` |
| `refund_sender` / `partial_refund` | ⛔ exige un paiement encaissé |
| Cycle `confirm-pickup → in_transit → confirm-delivery` | ⛔ **verrouillé derrière le paiement** |
| `release_traveler_payment` après livraison confirmée | ⛔ exige la livraison, donc le paiement |
| **Litige financier** (décisions refund/release) | ⛔ exige un paiement encaissé |
| Webhook Stripe | ⛔ CLI absente |

**Aucun de ces points n'est marqué OK.** Ils le deviendront après l'étape §4.

---

## 7bis. Contexte historique — le flux Stripe **a déjà fonctionné** (encourageant)

Inspection de la base locale (lecture seule). **Aucune de ces lignes n'a été
créée par cette session** — ma session n'a produit que **2 paiements, tous deux
en `requires_action`**.

| Période | Statut | `mode` | `simulation` | Interprétation |
|---|---|---|---|---|
| 19–23 juin 2026 | **`paid`** ×6 | `stripe_test` | **`false`** | **Vrais paiements Stripe test complétés dans un navigateur** |
| 20 juin 2026 | **`refunded`** ×2 | `stripe_test` | **`false`** | **Vrais remboursements Stripe test** |
| 16 juin 2026 | `paid` ×4 | `dev` | `true` | Paiements **simulés** (ancien chemin manuel) |

**Payouts existants :** 2, tous deux `paid`, du **16 juin** — donc issus de l'ère
des paiements **simulés**, pas d'un encaissement Stripe réel.

**Ce que cela nous apprend :**

- ✅ Le flux `initiate → Checkout → confirm → paid` et le **remboursement Stripe
  test** ont **déjà fonctionné réellement** sur ce projet (`simulation: false`).
  L'étape manuelle du §4 a donc de fortes chances de passer sans accroc.
- ⚠️ **Cela ne vaut pas validation de cette phase** : ces paiements sont
  antérieurs, sur du code depuis modifié (notamment BUG-06 en 50-4). **Rien n'est
  marqué « testé OK » sur cette base.**
- ⚠️ Le cycle payout **`PAYABLE → PROCESSING → PAID`** semble n'avoir **jamais**
  été exercé après un **vrai** encaissement Stripe — les 2 payouts `paid`
  proviennent de paiements simulés. **C'est le maillon le moins éprouvé du
  produit.**

> Ces lignes font partie des **données de test à purger** (voir §14.8 du rapport).

---

## 8. Bug trouvé

### 🟠 BUG-10 — `PATCH /payments/:id/mark-paid` est totalement inutilisable (400)

| | |
|---|---|
| **Endpoint** | `PATCH /api/v1/payments/:id/mark-paid` |
| **Réel** | **400 pour tout le monde — admin compris**, avec ou sans corps |
| **Erreur** | `{"message":["property providerPaymentIntentId should not exist"],"statusCode":400}` |
| **Fichier** | `apps/backend/api/src/modules/payments/dto/mark-payment-paid.dto.ts` |

**Cause racine — même famille que BUG-01.** Le DTO ne porte **aucun décorateur
class-validator** :

```ts
export class MarkPaymentPaidDto {
  providerPaymentIntentId?: string;   // aucun @IsOptional() @IsString()
}
```

Avec `target: ES2022` (donc `useDefineForClassFields` implicite), TypeScript
**définit réellement le champ** sur l'instance (valeur `undefined`). La
`ValidationPipe` tourne en `whitelist: true, forbidNonWhitelisted: true` : la
propriété existe mais n'est **pas whitelistée** (aucun décorateur) → rejet
systématique, **même avec un corps vide**.

**Vérifié :** `{}` → 400 · sans corps → 400 · `{"providerPaymentIntentId":"pi_test_qa"}`
→ 400 · **avec le token admin → 400**.

**Comparaison :** `ResolveDisputeDto` porte 5 décorateurs `@Is…` et fonctionne.
`MarkPaymentPaidDto` en a **0**.

**Impact :** l'unique voie de **secours manuelle** admin (utile si un webhook est
manqué en production) est **morte**. Impact **faible aujourd'hui** : le parcours
Stripe nominal ne l'utilise pas. **Aucun risque de sécurité** — l'endpoint est
admin-only (`validateManualPaymentMarkPaidAccess` lève bien un
`ForbiddenException`, code déjà correct).

**Correction proposée (non appliquée en 50-5) :**

```ts
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class MarkPaymentPaidDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  providerPaymentIntentId?: string;
}
```

**Pourquoi ce n'était PAS corrigé en 50-5 :**

1. Le périmètre n'autorisait `payments/**` que « si correction **strictement
   nécessaire** » — or l'objectif (valider le **vrai** cycle Stripe) ne l'exigeait pas.
2. Cet endpoint est **précisément le chemin de contournement de Stripe**
   (`simulation: true`). Le réactiver silencieusement pendant une phase dont la
   règle centrale est « ne jamais inventer un `PAID` » méritait une **décision
   explicite**.

> ## ✅ CORRIGÉ EN PHASE 52-1 (2026-07-16)
>
> La correction ci-dessus a été **appliquée telle quelle** et vérifiée au runtime :
> `PATCH /payments/:id/mark-paid` renvoie désormais **404** sur un UUID
> inexistant (au lieu de 400) et **403** pour un non-admin sur un vrai paiement.
>
> ⚠️ **L'endpoint reste une constatation manuelle hors Stripe**
> (`simulation: true`, `mode: 'manual_test'`). Il n'a **pas** été utilisé pour
> marquer un paiement payé : le paiement `03d1bcdb-…` est **toujours en
> `requires_action`**. Le §4 (complétion navigateur) reste **la seule voie
> honnête** vers un `PAID` réel. Voir `manual-qa-run.md` §15.

---

## 9. Décisions à prendre avant Flutter

### 9.1 Paiement mobile : Checkout web vs PaymentSheet natif — ❗ **non tranché**

**Le flux actuel, désormais entièrement documenté :**

```
POST /payments/bookings/:id/initiate
   -> payment.status = requires_action
   -> metadata.stripeCheckoutUrl = https://checkout.stripe.com/c/pay/cs_test_…
   -> [PAGE WEB HÉBERGÉE STRIPE — saisie carte]
   -> redirection success_url : /bookings?payment=success&session_id=cs_test_…
   -> POST /payments/confirm-checkout-session { sessionId }
   -> payment.status = paid
```

| Option | Avantages | Coût |
|---|---|---|
| **A — WebView / navigateur externe** sur `stripeCheckoutUrl` | ✅ **zéro backend à écrire** — l'existant suffit | UX « navigateur » ; **exige des deep links** pour le retour ; interception d'URL fragile |
| **B — PaymentSheet natif** (`flutter_stripe`) | ✅ UX native, Apple/Google Pay | ❌ **aucun endpoint PaymentIntent** aujourd'hui → **backend à écrire** ; ❌ **nouvelle dépendance** |

> **Recommandation :** **Option A pour le MVP mobile** — le backend est déjà prêt
> et vérifié. Option B seulement si l'UX de paiement devient un enjeu commercial.
> **Décision utilisateur requise.**

### 9.2 Deep links — ❌ toujours absents, **désormais bloquants**

`success_url` / `cancel_url` pointent en dur vers **`http://localhost:3000`**
(web). En mobile, il faudra un schéma applicatif (`coligo://payment/success`) ou
un App Link / Universal Link, **et rendre ces URLs configurables côté backend**
(actuellement `STRIPE_WEB_APP_URL`). **Prérequis de l'option A.**

### 9.3 Webhooks — à valider avant la production

`confirm-checkout-session` suffit au retour nominal, mais si l'utilisateur ferme
l'app pendant le paiement, **seul le webhook** peut confirmer. À tester avec la
Stripe CLI (`stripe listen --forward-to localhost:4000/api/v1/payments/webhook`)
avant toute mise en production. `STRIPE_WEBHOOK_SECRET` est déjà configuré.

### 9.4 Rappels déjà connus

- **Refresh token** ❌ absent (JWT 7 j).
- **`estimatedPriceUsd`** dépend du prix/kg du **trajet** — ne jamais recalculer.
- **`PAYABLE` ≠ `PAID`** — libellés honnêtes obligatoires.

---

## 10. Prochaine étape — PHASE 50-6

1. **Compléter le paiement test dans le navigateur** (§4) — **la seule action
   bloquante**, ~5 minutes.
2. Rejouer ensuite, dans l'ordre : wallet → `confirm-pickup` → `in_transit` →
   `confirm-delivery` → `release` → payout `PAYABLE → PROCESSING → PAID` →
   refund / partial refund → litige financier.
3. Arbitrer **BUG-10** et le **paiement mobile** (§9.1) + **deep links** (§9.2).
4. Purger les données de test **et le compte admin QA**.
