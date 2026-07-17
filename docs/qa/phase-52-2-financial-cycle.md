# ColiGo — PHASE 52-2 : cycle financier complet validé (Stripe test)

**Date :** 2026-07-17
**Nature :** QA runtime. **Aucun code modifié.**
**Rapport de session :** [`manual-qa-run.md`](./manual-qa-run.md) §16

---

## ✅ Résultat en une phrase

**Le cycle financier complet de ColiGo est validé de bout en bout, pour la
première fois du projet**, avec un **vrai paiement Stripe en mode test** complété
dans un navigateur — de l'encaissement jusqu'au versement voyageur constaté.

> **Aucun `PAID` inventé. Aucune écriture directe en base. Aucun contournement de
> Stripe. Aucun paiement live. Aucun email réel.**

---

## 1. Environnement

| Élément | Valeur |
|---|---|
| `STRIPE_SECRET_KEY` | **`sk_test_`** ✅ |
| Clés `sk_live` | **0** (backend + racine) ✅ |
| `livemode` (confirmé par Stripe) | **`false`** ✅ |
| `EMAIL_PROVIDER` | `console` → aucun envoi réel ✅ |
| API `:4000` / Web `:3000` | 200 / 200 ✅ |

## 2. Objets QA

| Élément | Valeur |
|---|---|
| Sender | `qa-sender-phase50@coligo.test` |
| Traveler | `qa-traveler-phase50@coligo.test` — `traveler`, **`isKycVerified: true`** |
| **bookingId** | `838fad3a-5e56-4d63-82c6-790031c3b878` |
| **paymentId** | `03d1bcdb-f2b5-4971-ba87-ca096918bd3b` |
| **sessionId** | `cs_test_a16QFd20DqqWC0jpvOBYikhKXoV1732EqOnbCBFCnJ5G96wZNrACXdkYm9` |
| **payoutId** | `713d818b-2862-4a73-a9d1-ebad27cb33ce` |
| PaymentIntent Stripe | `pi_3Tu5z8Iv3VRB9wTB4AnogNYr` |
| Montant | **25,99 $** = 3 kg × 7 $ (21) + 4,99 fixe · commission **3,15** · payout **17,85** |

## 3. Preuve Stripe — paiement réel (mode test)

Interrogation directe de l'API Stripe **après** le paiement navigateur :

```
status           = complete
payment_status   = paid
livemode         = False        <-- mode TEST, aucun argent réel
amount_total     = 2599 USD     <-- == booking.priceUsd (25,99 $)
payment_intent   = pi_3Tu5z8Iv3VRB9wTB4AnogNYr
metadata.bookingId = 838fad3a-5e56-4d63-82c6-790031c3b878
metadata.paymentId = 03d1bcdb-f2b5-4971-ba87-ca096918bd3b
```

**`POST /payments/confirm-checkout-session`** (token **sender**) → **201** :

```
paid                    = True
message                 = Paiement Stripe confirmé avec succès.
payment.status          = paid
providerPaymentIntentId = pi_3Tu5z8Iv3VRB9wTB4AnogNYr
metadata.simulation     = False     <-- PREUVE : vrai Stripe, pas une simulation
metadata.confirmedBy    = success_return
metadata.stripeMode     = test
```

> `simulation: false` est la **preuve décisive** : ce `PAID` provient de Stripe,
> pas de `mark-paid` (qui écrit `simulation: true`).

## 4. Cycle complet — étapes validées

| # | Étape | Endpoint | Résultat |
|---|---|---|---|
| 1 | Réservation acceptée | `PATCH /bookings/:id` | `accepted` ✅ |
| 2 | Initiation | `POST /payments/bookings/:id/initiate` | 201, `requires_action` ✅ |
| 3 | **Paiement Stripe navigateur** | Checkout (carte test `4242…`) | **`payment_status: paid`** ✅ |
| 4 | Confirmation | `POST /payments/confirm-checkout-session` | 201, `paid: true` ✅ |
| 5 | `payment.status` | — | **`paid`** ✅ |
| 6 | `booking.paymentStatus` | — | **`paid`** ✅ |
| 7 | Remise colis | `PATCH /bookings/:id/confirm-pickup` (`387596`) | 200, `picked_up` ✅ |
| 8 | En transit | `PATCH /bookings/:id` | 200, `in_transit` ✅ |
| 9 | Livraison | `PATCH /bookings/:id/confirm-delivery` (`954939`) | 200, `delivered`, `deliveryConfirmedAt` ✅ |
| 10 | **Release** | `PATCH /payments/bookings/:id/release` (admin) | 200, `released` ✅ |
| 11 | Payout créé **automatiquement** | (par le release) | **`payable`**, 17,85 $ ✅ |
| 12 | **PAYABLE → PROCESSING** | `PATCH /payouts/:id/processing` | 200, `pending` ✅ |
| 13 | **PROCESSING → PAID** | `PATCH /payouts/:id/mark-paid` | 200, **`paid`** ✅ |

**État final vérifié en base :**

```
payout  713d818b | paid     | 17.85 | TEST_TRANSFER_PHASE_52_2_20260717
payment 03d1bcdb | released | 25.99 | simulation = false
```

> **Le payout n'est PAS créé par `prepare`** dans ce flux : c'est le **release**
> qui le crée automatiquement au statut `payable`. `POST /payouts/bookings/:id/prepare`
> est un chemin **alternatif** (il exige `payment.status = PAID`), devenu
> inutilisable une fois le paiement `released` → **400**. Comportement cohérent,
> non documenté jusqu'ici.

## 5. ⚠️ Nature réelle du payout — à ne pas surinterpréter

Le versement est une **constatation administrative manuelle**, **pas** un
transfert Stripe Connect :

```
transferMode = manual_external
note = "Versement exécuté hors plateforme puis constaté ici.
        Aucun transfert Stripe Connect automatique."
providerTransferId = TEST_TRANSFER_PHASE_52_2_20260717   (référence de TEST)
```

**Aucun argent n'a réellement été envoyé au voyageur.** Le statut `paid` signifie
« l'équipe ColiGo déclare avoir effectué le virement hors plateforme ». Le
virement Stripe Connect réel **reste à implémenter** — c'est une **décision
produit**, pas un bug.

## 6. Wallets — avant / après

| Moment | Wallet **traveler** |
|---|---|
| Avant paiement | `releasedUsd: 0` · `pendingUsd: 0` · `inactiveUsd: 29.75` · **`availableUsd: 0`** |
| Après paiement (`paid`) | `pendingUsd: **17.85**` · `releasedUsd: 0` · **`availableUsd: 0`** ✅ |
| Après livraison | inchangé — **la livraison seule ne libère rien** ✅ |
| Après release | `releasedUsd: **17.85**` · `pendingUsd: 0` · `availableUsd: **17.85**` |
| **Après payout PAID** | **inchangé : `availableUsd: 17.85`** ⚠️ → **BUG-11** |

Wallet **sender** : reste à **0 partout** malgré un paiement de 25,99 $ — le
wallet est **exclusivement orienté voyageur** (il ne trace pas les dépenses du
payeur). À confirmer : est-ce le comportement produit voulu ?

**Comportement honnête confirmé ✅** : entre le paiement et le release, le
montant est en `pendingUsd` et **jamais** en `availableUsd` — le voyageur ne voit
jamais « disponible » de l'argent non libéré.

## 7. Garde-fous — tous vérifiés ✅

| Action | Résultat |
|---|---|
| `release` **avant** livraison | **400** « ...qu'après livraison confirmée » |
| `confirm-pickup` **mauvais code** | **400** « Code de remise invalide. » |
| `release` par un **non-admin** | **403** |
| `mark-paid` **depuis PAYABLE** (sans PROCESSING) | **400** « ...doit d'abord être mis en traitement » |
| `mark-paid` **sans référence de virement** | **400** « Une référence de virement est obligatoire » |
| `mark-paid` par un **non-admin** | **403** |
| **Refund après payout** | **400** |
| **Double payout** (`prepare`) | **400** |
| **PROCESSING après PAID** | **400** |
| **Double release** | **200 — idempotent volontaire** (`alreadyReleased: true`) ; **aucun payout dupliqué** (total inchangé : 3) |
| **Double `mark-paid`** | **200 — idempotent** (retourne le payout tel quel) |
| Payout : vue **traveler** | ne voit **que le sien** (1/3) ✅ |

> La correction DTO de **PHASE 52-1** est validée en conditions réelles : la règle
> « référence de virement obligatoire » **fonctionne toujours** — elle avait été
> volontairement laissée dans le service, pas déplacée dans le DTO.

## 8. Notifications & emails ✅

| Destinataire | Notifications reçues |
|---|---|
| Sender | « Paiement confirmé », « Réservation acceptée » |
| Traveler | « Paiement reçu pour une livraison », « Livraison confirmée », « Versement en traitement », « Versement payé » |

**Emails : `skipped`** (mode console) — « ColiGo — Paiement confirmé ». **Aucun
email réel envoyé.**

---

## 9. Bug trouvé

### 🟠 BUG-11 — Le wallet ignore totalement les payouts

| | |
|---|---|
| **Constat** | Après un payout **`paid`**, le wallet du voyageur affiche toujours **`availableUsd: 17.85`** |
| **Fichier** | `apps/backend/api/src/modules/payments/payments.service.ts` (`getMyWallet`, ~l. 424-480) |

**Cause racine — vérifiée :** `getMyWallet` agrège **uniquement** les
`payment_transactions` par statut :

```
RELEASED -> releasedUsd     PAID -> pendingUsd
REFUNDED -> refundedUsd     autres -> inactiveUsd

availableUsd = releasedUsd        // ligne 477, égalité stricte
```

Il **n'interroge jamais** `payout_transactions` (vérifié : 0 référence dans la
méthode). Le solde « disponible » ne **décroît donc jamais**, même après
versement effectif.

**Impact :**
- Le voyageur voit **17,85 $ « disponibles »** alors que l'argent lui a déjà été versé.
- **Risque de double versement** : un admin se fiant au wallet peut payer deux fois.
- Le solde ne fait que croître, sans jamais refléter les sorties.

**Correction envisageable (NON appliquée en 52-2) :** soustraire les payouts `paid`
de `availableUsd`, soit `availableUsd = releasedUsd − payoutsPaidUsd`.

**Pourquoi ce n'était PAS corrigé en 52-2 :** cela **modifie la règle métier du
wallet** (interdit par les règles 16-17 de cette phase) et exigeait une **décision
produit** : `availableUsd` doit-il signifier « libéré » ou « libéré mais pas encore
versé » ?

> ## ✅ CORRIGÉ EN PHASE 52-3 (2026-07-17)
>
> Arbitrage retenu : **`availableUsd` = montant encore réellement à verser**.
>
> ```
> availableUsd = max(releasedUsd − paidOutUsd − payoutProcessingUsd, 0)
> ```
>
> `releasedUsd` est **conservé** comme total historique. Trois champs ajoutés :
> `paidOutUsd`, `payoutProcessingUsd`, `payoutPayableUsd`.
>
> **Vérifié au runtime sur la donnée de 52-2, sans aucune mutation :**
> `availableUsd: 17.85 → 0` · `paidOutUsd: 17.85` · `releasedUsd: 17.85` (inchangé).
>
> ➡️ Détail : [`manual-qa-run.md`](./manual-qa-run.md) §17.

---

## 10. Non testé — et pourquoi

| Domaine | Raison |
|---|---|
| **Refund complet** | Exige une réservation **payée séparée**. La réservation principale est désormais `released` + payout `paid` : la rembourser corromprait la preuve du cycle. → **second paiement navigateur requis** |
| **Partial refund** | Idem |
| **Litige financier** (`refund_sender`, `partial_refund`, `release_traveler_payment` via litige) | Idem — exige une réservation payée séparée |
| **Webhook Stripe** | **Stripe CLI non installée**. Le parcours nominal passe par `confirm-checkout-session` ; le webhook resterait indispensable **en production** si l'utilisateur ferme l'app pendant le paiement |
| **Virement Stripe Connect réel** | **N'existe pas** — le payout est `manual_external` par conception |

> Ces points **n'ont pas été simulés**. Conformément aux consignes, un second
> paiement navigateur sera demandé plutôt que contourné.

## 11. Bugs et risques connus reconduits (§12 de la phase)

| Sujet | État |
|---|---|
| `confirm-checkout-session` accepte des champs non attendus | ✅ **Confirmé** — corps typé par un `type` TS, non validé (voir `manual-qa-run.md` §15.7) |
| Messages Stripe bruts exposés | ✅ Confirmé (`"No such checkout.session: ..."`) — aucun secret, mais fuite d'un message interne |
| `success_url` / `cancel_url` en dur vers `localhost:3000` | ✅ Confirmé — **bloquant pour le mobile** |
| Webhook non testé | ✅ Confirmé |
| Deep links absents | ✅ Confirmé |
| `payout mark-paid` fonctionnel mais **manuel** | ✅ Confirmé — `manual_external` |
| Wallet incohérent | 🟠 **BUG-11 — trouvé** |
| Release avant livraison | ✅ Refusé |
| Refund après payout | ✅ Refusé |
| Double refund / payout / release | ✅ Aucun doublon possible |

## 12. Données QA créées — à purger

| Type | Identifiant | Note |
|---|---|---|
| Paiement **réel Stripe test** | `03d1bcdb-…` → `released` | PaymentIntent `pi_3Tu5z8…` — **mode test**, aucun argent réel |
| Payout | `713d818b-…` → `paid` | Référence **fictive** `TEST_TRANSFER_PHASE_52_2_20260717` |
| Réservation | `838fad3a-…` → `delivered` / `released` | Cycle complet |
| Notifications | 4 côté traveler, 2 côté sender | — |
| Emails | `skipped` uniquement | Aucun envoi réel |

⚠️ **Le payout `paid` avec une référence de TEST ne doit jamais être confondu avec
un vrai versement.** À purger avec le reste des données QA (voir §12.11 et §13.9
de `manual-qa-run.md`), **ainsi que le compte admin QA**.

## 13. Impact

**Flutter :** le cycle financier backend est désormais **prouvé**. Les écrans
paiement/wallet peuvent être conçus sur des contrats **vérifiés**. Restent
bloquants : **deep links** (`success_url` en dur), **décision Checkout vs
PaymentSheet**, **refresh token**. **Ne pas afficher `availableUsd` comme un solde
réellement disponible tant que BUG-11 n'est pas tranché.**

**Production :** bloquants restants → **BUG-11**, **webhook non testé**,
**virement Stripe Connect inexistant** (le versement reste manuel), suppression de
compte / reset mot de passe absents, purge des données QA et du compte admin QA.
