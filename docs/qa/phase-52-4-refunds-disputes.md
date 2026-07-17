# ColiGo — PHASE 52-4 : remboursements et litiges financiers

**Date :** 2026-07-17
**Nature :** QA runtime avec **3 vrais paiements Stripe test**. **Aucun code modifié.**
**Rapport de session :** [`manual-qa-run.md`](./manual-qa-run.md) §18

---

## ✅ Résultat

**Tous les scénarios financiers demandés sont validés** avec de vrais paiements et
de vrais remboursements Stripe en mode test.

| Scénario | Testé |
|---|---|
| Refund complet | ✅ **oui** |
| Partial refund | ✅ **oui** |
| Litige → `partial_refund` | ✅ **oui** |
| Litige → `refund_sender` | ✅ **oui** |
| Litige → `release_traveler_payment` | ✅ **oui** |
| Litige → `close_no_action` | ✅ oui |
| Wallet après chaque scénario | ✅ oui |
| Garde-fous (double refund, refund après release/payout, double payout) | ✅ oui |
| Webhook Stripe | ⛔ non (CLI absente) |

> **Aucun `PAID` inventé, aucun refund simulé, aucune écriture directe en base,
> aucun paiement live, aucun email réel.**

---

## 1. Environnement

`sk_test_` ✅ · **0 clé `sk_live`** ✅ · `livemode: false` sur les 3 sessions ✅ ·
`EMAIL_PROVIDER=console` ✅ · git propre avant test ✅ · **données 52-2 intactes**
(`payment released`, `payout paid`) ✅

## 2. Données QA créées

Trajet dédié `563053d8` (30 kg) — le trajet de 52-2 était passé `completed`.

| | bookingId | paymentId | PaymentIntent | Usage |
|---|---|---|---|---|
| **A** | `8196ce8b-…` | `d4537eb6-…` | `pi_3Tu6fYIv3VRB9wTB337Hf00w` | refund complet |
| **B** | `30eda555-…` | `8cc92677-…` | `pi_3Tu6hsIv3VRB9wTB1VT4oXB7` | partial refund + refund_sender |
| **C** | `991b46a8-…` | `633b4a52-…` | `pi_3Tu6qdIv3VRB9wTB25ECPPWC` | litige → release |

Chacune : **25,99 $** = 3 kg × 7 $ (21) + 4,99 fixe · commission **3,15** ·
payout **17,85**. Les 3 confirmées `paid` avec **`simulation: false`**.

---

## 3. Test A — Refund complet ✅

`PATCH /payments/bookings/8196ce8b-…/refund` (token sender) → **200**

| Vérification | Résultat |
|---|---|
| Refund **réel chez Stripe** | `re_3Tu6fYIv3VRB9wTB39hVZkx8` · `succeeded` · **2599 USD** · `reason: requested_by_customer` |
| `payment.status` | **`refunded`** |
| `booking.paymentStatus` | **`refunded`** |
| `booking.status` | **`cancelled`** |
| **Capacité du trajet restaurée** | **21 → 24 kg** ✅ |
| Payout créé sur A | **0** ✅ |
| Wallet | `refundedUsd: 17.85` · `pendingUsd: 53.55 → 35.7` · `availableUsd: 0` |
| Emails | **`skipped`** — « ColiGo — Remboursement confirmé » |

**Garde-fous :** tiers non participant → **403** · double refund → **400**
(« Cette réservation n'est pas payée ») · `payout prepare` sur remboursé →
**400**.

> **Note :** `PATCH /payments/bookings/:id/refund` **ne prend aucun montant** —
> le module payments ne fait **que du remboursement total**. Le partiel passe
> exclusivement par les litiges. Constat d'architecture, pas un bug.
> Il refuse aussi les statuts `picked_up`, `in_transit`, `delivered`, `disputed`.

## 4. Test B — Partial refund via litige ✅

Litige `8a0e7fd8-…` → review → `resolve { resolution: "partial_refund", partialRefundUsd: 10 }` → **200**

| Vérification | Résultat |
|---|---|
| Refund **réel chez Stripe** | `re_3Tu6hsIv3VRB9wTB1J5sNR4a` · `succeeded` · **1000 cents (10 $)** |
| `payment.status` | **`paid`** (reste payé — remboursement partiel) ✅ |
| `dispute.status` | `resolved` · `resolution: partial_refund` |
| `booking.status` | `disputed` → **`accepted`** (le litige résolu rend la réservation à son cours) |
| Trace | `metadata.partialRefunds[]` avec montant, date, `stripeRefundId`, statut |
| Payout créé sur B | **0** ✅ |

**Garde-fous :**

| Cas | Résultat |
|---|---|
| `partialRefundUsd: 999` (> total) | **400** « Le remboursement partiel doit être inférieur au montant total » |
| `partialRefundUsd: -5` | **400** `partialRefundUsd must not be less than 0` (DTO) |
| sans montant | **400** « Le montant du remboursement partiel doit être supérieur à 0 » |

## 5. Test B (suite) — Litige → `refund_sender` après un partiel ✅

Second litige `10209dd7-…` sur B → `resolve { resolution: "refund_sender" }` → **200**

**Le point le plus important : aucun sur-remboursement.** Vérifié directement
chez Stripe sur le PaymentIntent de B :

```
re_3Tu6hsIv3VRB9wTB1J5sNR4a  succeeded  1000 cents   (partiel)
re_3Tu6hsIv3VRB9wTB1IHj59VM  succeeded  1599 cents   (refund_sender = RELIQUAT exact)
TOTAL REMBOURSÉ = 2599 cents == amount_received (2599)
```

Le backend calcule correctement **25,99 − 10 = 15,99** pour le remboursement
complet consécutif à un partiel. **Excellent comportement.**

Effets : `payment.status: refunded` · `booking: cancelled / refunded` · capacité
du trajet restaurée **24 → 27 kg**.

## 6. Test C — Litige → `release_traveler_payment` ✅

| # | Étape | Résultat |
|---|---|---|
| 1 | Litige **avant** livraison → `release_traveler_payment` | **400** « ne peut être libéré que si la livraison a été confirmée » ✅ |
| 2 | `confirm-pickup` sur booking **`disputed`** | **400** « seulement quand la réservation est acceptée » ⚠️ voir §7 |
| 3 | `close_no_action` | **200** — dispute `rejected`, booking → **`accepted`** |
| 4 | `confirm-pickup` (`396095`) | **200** → `picked_up` |
| 5 | `confirm-delivery` depuis `picked_up` | **400** « seulement quand le colis est en transit » |
| 6 | `in_transit` puis `confirm-delivery` (`742777`) | **200** → `delivered`, `deliveryConfirmedAt` ✅ |
| 7 | Litige **après** livraison | **201** |
| 8 | `resolve { resolution: "release_traveler_payment" }` | **200** ✅ |
| 9 | Effets | `booking: delivered / released` · `payment: released` · **payout `90675e4b` créé au statut `payable`, 17,85 $** |

**Garde-fous :** refund après release → **400** · re-résoudre un litige résolu →
**400** (« Ce litige est déjà terminé »).

## 7. ⚠️ Contrainte de séquence découverte (comportement produit)

**Une réservation `disputed` bloque `confirm-pickup`.** Le chemin
litige → `release_traveler_payment` n'est donc possible que si la **livraison a
été confirmée AVANT l'ouverture du litige**.

Séquence viable : `paid → pickup → in_transit → delivered → litige → release`
Séquence impossible : `paid → litige → pickup` (bloqué)

**Ce n'est pas un bug** — c'est cohérent (un colis en litige ne circule pas) —
mais **non documenté** et contre-intuitif. Un litige ouvert trop tôt **fige la
réservation** jusqu'à résolution (`close_no_action` la débloque).

**Impact mobile/produit :** l'app doit **empêcher** l'ouverture d'un litige avant
livraison si l'utilisateur veut ensuite que le voyageur soit payé, ou expliquer
que le litige suspend la livraison.

## 8. Wallet — évolution complète (formule 52-3 validée)

| Moment | pending | released | available | paidOut | processing | payable | refunded |
|---|---|---|---|---|---|---|---|
| Après les 3 paiements | **53.55** | 17.85 | 0 | 17.85 | 0 | 0 | 0 |
| Après refund A | 35.7 | 17.85 | 0 | 17.85 | 0 | 0 | **17.85** |
| Après partial refund B | 35.7 | 17.85 | 0 | 17.85 | 0 | 0 | 17.85 |
| Après release C | 17.85 | **35.7** | **17.85** | 17.85 | 0 | **17.85** | 17.85 |
| Après C en PROCESSING | 17.85 | 35.7 | **0** | 17.85 | **17.85** | 0 | 17.85 |
| Après refund_sender B | **0** | 35.7 | **0** | 17.85 | 17.85 | 0 | **35.7** |

**Formule vérifiée à chaque étape :** `availableUsd = releasedUsd − paidOutUsd −
payoutProcessingUsd` · **jamais de valeur négative** · **aucun montant remboursé
ne devient disponible** ✅

> ### ✅ Les branches « à confirmer » de 52-3 sont désormais prouvées
> - **`payoutPayableUsd`** exercée : payout de C créé `payable` → 17,85
> - **`payoutProcessingUsd`** exercée : `PAYABLE → PROCESSING` a fait passer
>   `availableUsd` de **17,85 → 0**
>
> Restent non exercées : `FAILED` / `CANCELLED` (aucun payout dans ces statuts).

---

## 9. 🟠 BUG-12 — Le partial refund n'ajuste pas la part du voyageur

| | |
|---|---|
| **Fichier** | `apps/backend/api/src/modules/payments/payments.service.ts` (~1258-1330) |
| **Constat** | Le remboursement partiel écrit **uniquement** `metadata.partialRefunds[]`. Il ne modifie **ni `payment.amountUsd` ni `payment.travelerPayoutUsd`** |

**Vérifié :** `travelerPayoutUsd` n'est **jamais réassigné** dans le service
(seule lecture, ligne 424 dans `getMyWallet`). Après le partiel de 10 sur B, le
wallet comptait **toujours 17,85** en `pendingUsd` pour cette réservation.

**Risque financier (arithmétique) :**

```
Sender paie            25,99
Remboursé au sender   −10,00
ColiGo détient         15,99
Payout voyageur dû     17,85   (inchangé)
=> DÉFICIT             −1,86   (ColiGo perd sa marge de 8,14 ET 1,86 de plus)
```

**Scénario d'exposition :** partial refund → livraison → release → payout du
**montant plein**.

> **Honnêteté :** le déficit **n'a pas été matérialisé jusqu'au payout** — B a
> ensuite été **entièrement remboursée**, ce qui a soldé le compte. Le risque est
> établi par **lecture de code + observation du wallet** (17,85 conservé en
> pending après un partiel de 10), **pas** par une perte constatée de bout en bout.

**Non corrigé — décision produit requise.** Corriger impose de **trancher la
répartition** : le remboursement partiel sort-il (a) de la marge ColiGo d'abord,
(b) au prorata commission/payout, (c) de la part voyageur uniquement ? Cela
touche les **règles de commission et de payout**, interdites par les règles 16-17
de cette phase.

---

## 10. Bugs et risques reconduits

| Sujet | État |
|---|---|
| Webhook Stripe | ⛔ **non testé** — Stripe CLI absente. **Indispensable en production** |
| `success_url` en dur vers `localhost:3000` | ✅ confirmé — bloquant mobile |
| Endpoints à corps non validé (`type` TS) | ✅ confirmé (§15.7 de `manual-qa-run.md`) |
| Erreurs Stripe brutes exposées | ✅ confirmé |
| Payout = `manual_external` | ✅ confirmé — **aucun transfert Stripe Connect** |
| Wallet compte un refund comme payable | ✅ **NON** — vérifié, `refundedUsd` isolé |
| Payout créé sur une réservation remboursée | ✅ **NON** — 400 |
| Dispute permet release sans livraison | ✅ **NON** — 400 |
| Double refund / double payout / double release | ✅ tous refusés ou idempotents |

## 11. Données QA à purger

| Type | Identifiant | Note |
|---|---|---|
| Trajet | `563053d8` (30 kg, 01/12/2026) | capacité revenue à 27 kg |
| Booking A | `8196ce8b` → `cancelled` / `refunded` | **refund Stripe réel 25,99** |
| Booking B | `30eda555` → `cancelled` / `refunded` | **2 refunds Stripe réels : 10 + 15,99** |
| Booking C | `991b46a8` → `delivered` / `released` | payout `90675e4b` en **`pending`** (processing) |
| Paiements | `d4537eb6`, `8cc92677`, `633b4a52` | **vrais Stripe test**, `simulation: false` |
| Litiges | 4 (`8a0e7fd8`, `2cd8c64c`, `b485d9d0`, `10209dd7`) | — |
| Payout | `90675e4b` — **`pending` (en traitement), 17,85 $** | ⚠️ **à clore ou purger** |

⚠️ **Le payout `90675e4b` reste en `pending`** : je ne l'ai pas passé `paid` pour
ne pas créer une référence de virement fictive supplémentaire. À purger avec le
reste, **ainsi que le compte admin QA**.

## 12. Impact

**Mobile :** les contrats refund/litige sont **vérifiés**. L'app doit gérer :
`partial_refund` laisse le paiement `paid` ; `refund_sender` annule la
réservation ; un litige **avant livraison fige la réservation** ; `availableUsd`
est fiable (52-3).

**Production :** bloquants restants → **webhook non testé**, **BUG-12**,
**virement Stripe Connect inexistant**, suppression de compte / reset mot de
passe absents, purge des données QA + compte admin QA.
