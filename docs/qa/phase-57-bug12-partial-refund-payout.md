# ColiGo — PHASE 57 : correction BUG-12 (partial refund / part voyageur)

**Date :** 2026-07-18
**Correctif :** commit `5f436e6` (« Fix partial refund traveler payout calculation »).
**Nature :** correction backend + **validation runtime réelle** (vrai paiement +
vrai remboursement Stripe test). **Aucune donnée forcée, aucun `mark-paid`.**

---

## 1. Cause racine

`refundPaidBookingPartiallyFromDispute` (`payments.service.ts`) créait le refund
Stripe et écrivait `metadata.partialRefunds[]`, mais **ne réduisait jamais** la
part voyageur. Or **deux champs** la portent :

- `payment.travelerPayoutUsd` → lu par `getMyWallet` (pending/released) ;
- `booking.travelerPayoutUsd` → lu par la **création de payout au release**
  (`releasePaidBooking`, `releasePaidBookingFromDispute`, `prepareBookingPayout`).

Un fix ne touchant qu'un seul des deux serait resté incomplet.

**Conséquence (avant) :** après un partiel de 10 sur 25,99, la part voyageur
restait à 17,85 alors que ColiGo ne détenait plus que 15,99 → **déficit potentiel
de 1,86** si la réservation était ensuite livrée et libérée.

## 2. Règle produit appliquée (MVP)

Le remboursement est prélevé **d'abord sur la part voyageur** ; la marge/commission
ColiGo absorbe le dépassement éventuel.

```
newTravelerPayoutUsd = max(oldTravelerPayoutUsd − partialRefundUsd, 0)
```

Appliqué **aux deux champs** (`payment` + `booking`), cumulatif, jamais négatif,
arrondi à 2 décimales.

## 3. Ancienne vs nouvelle logique

| | Avant | Après |
|---|---|---|
| `payment.travelerPayoutUsd` | inchangé | `max(old − refund, 0)` |
| `booking.travelerPayoutUsd` | inchangé | `max(old − refund, 0)` |
| Plafond partiel | `< amountUsd` (brut) | `< amountUsd − déjà remboursé` (**cumul**) |
| Métadonnées | `partialRefunds[]` | + `partialRefundedTotalUsd`, `travelerPayoutAfterRefundUsd` |

Le **refund complet** reste inchangé : `stripe.refunds.create` sans `amount` →
Stripe rembourse automatiquement le reliquat (aucun sur-remboursement).

## 4. Fichier modifié

`apps/backend/api/src/modules/payments/payments.service.ts` :
- `refundPaidBookingPartiallyFromDispute` (réduction des 2 champs + validation
  cumulative + métadonnées) ;
- helper privé `round2Value`.

Aucun autre module, aucune règle de commission, aucun changement Stripe/webhook.

## 5. Validation runtime réelle

**Paiement Stripe réel utilisé : OUI.** **Partial refund Stripe réel : OUI.**

| Élément | Valeur |
|---|---|
| Réservation QA | `e800120d-a510-4ce9-87a4-652745c264dc` |
| Paiement | `54e038e0-cd41-4ec1-9e51-5acc58f4a896` |
| PaymentIntent Stripe | `pi_3TuVeyIv3VRB9wTB4kJTjXAJ` (`simulation: false`) |
| Montant | 25,99 $ · payout initial 17,85 $ |

### Avant / après partial refund de 10 $

| Champ | Avant | Après |
|---|---|---|
| `payment.travelerPayoutUsd` | **17,85** | **7,85** ✅ |
| `booking.travelerPayoutUsd` | **17,85** | **7,85** ✅ |
| `amountUsd` (brut) | 25,99 | 25,99 (inchangé) ✅ |
| `metadata.partialRefundedTotalUsd` | — | **10** ✅ |
| `metadata.travelerPayoutAfterRefundUsd` | — | **7,85** ✅ |
| Refund Stripe | — | `re_3TuVey…` **succeeded**, 1000 cents ✅ |
| Wallet `pendingUsd` (cette résa) | 17,85 | **7,85** ✅ |
| Payout créé | 0 | **0** ✅ |

### Release après partial refund — le test décisif

| Élément | Résultat |
|---|---|
| Cycle livraison (pickup → in_transit → delivered) | 200 / 200 / 200 ✅ |
| `payment.status` | `released` ✅ |
| **Payout créé** | `d2f9b92d` — **`amountUsd = 7,85`** (et **non** 17,85) ✅ |
| Wallet après release | `pending: 0`, `available: 7,85`, `payoutPayable: 7,85` ✅ |
| **Déficit** | **AUCUN** ✅ |

## 6. Non-régression

| Test | Résultat |
|---|---|
| Full refund après release | **400** refusé ✅ |
| Partial refund après release | **400** « nécessite un paiement au statut paid » ✅ |
| **BUG-11** formule wallet | `available = released − paidOut − processing` = `43,55 − 17,85 − 17,85 = 7,85` = `available` ✅ · aucune valeur négative |
| Données financières | inchangées (aucune suppression) |
| Emails réels | **0** (mode console) |

**Déjà validés en PHASE 52-4 (non re-testés ici pour éviter un 2ᵉ paiement) :**
`refund_sender` après partiel rembourse **exactement le reliquat** (15,99 sur un
paiement déjà remboursé de 10, total Stripe = montant payé) ; double partial
refund cumulatif. La validation cumulative du plafond
(`remainingRefundableUsd`) renforce désormais ce comportement côté ColiGo.

## 7. Impact

- **Wallet** : `pendingUsd`/`releasedUsd` reflètent la part voyageur réelle après
  remboursement partiel.
- **Payout** : le versement créé au release utilise la part réduite → **plus de
  déficit**.
- **Mobile** : `travelerPayoutUsd` (payment + booking) est désormais fiable après
  partiel — l'app peut l'afficher comme montant réellement dû.

## 8. Limites / à confirmer

- `travelerPayoutLocal` (devise locale) reste **historique** : le payout et le
  wallet raisonnent en USD, la correction porte sur les champs USD. À aligner si
  un affichage en devise locale de la part voyageur post-refund est ajouté.
- `refund_sender` après partiel et double partiel cumulatif : logique inchangée
  depuis 52-4 + validation cumulative ajoutée ; non re-exécutés runtime dans cette
  phase (exigeraient un second paiement navigateur).

## 9. Données QA créées (à purger)

Réservation `e800120d` (delivered / released, payout `d2f9b92d` **payable** 7,85) ·
paiement `54e038e0` (vrai Stripe test, released) · refund Stripe `re_3TuVey…`
(10 $) · trajet/colis QA 57 · 2 litiges (`bc1ae54d` résolu partial_refund + 1
litige de test garde-fou) · notifications. À purger avec le reste des données QA
`@coligo.test`.

## 10. Statut

✅ **BUG-12 corrigé et VALIDÉ RUNTIME** (vrai paiement + vrai remboursement Stripe
test, part voyageur réduite sur les 2 champs, payout au release réduit, aucun
déficit, aucune régression).
