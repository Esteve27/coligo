# PHASE 86-B — Actions tracking / livraison mobile

**Date :** 2026-07-22 · **Base :** commit `72ccc3d` (`docs(mobile): audit
tracking delivery contract`). **Périmètre :** `apps/mobile` uniquement.
**Aucun endpoint inventé, aucun contrat API modifié, backend/web/admin intacts,
aucun paiement/payout libéré, aucun secret touché, rien commité.**

## Objectif

Ajouter côté mobile les **actions de suivi/livraison** (confirmer prise en
charge, confirmer livraison, annuler, annuler+rembourser) en réutilisant
**strictement** le contrat backend existant (audit 86-A), avec confirmation par
**code OTP à 6 chiffres**. Le mobile reste **affichage** pour tout le reste ;
`release-payment` n'est **jamais** exposé (admin only).

---

## 1. Endpoints utilisés (existants, contrat inchangé)

| Méthode | Endpoint | Corps | Rôle mobile |
|---|---|---|---|
| `PATCH` | `/bookings/:id/confirm-pickup` | `{ code }` | voyageur confirme la remise |
| `PATCH` | `/bookings/:id` | `{ status: 'in_transit' }` | voyageur déclare en transit |
| `PATCH` | `/bookings/:id/confirm-delivery` | `{ code }` | voyageur confirme la livraison |
| `PATCH` | `/bookings/:id/cancel` | — | participant annule (non payé) |
| `PATCH` | `/bookings/:id/cancel-with-refund` | — | participant annule + rembourse (payé) |
| `GET` | `/bookings/:id` | — | fallback de rafraîchissement après action |

> **`PATCH /bookings/:id` — le mobile n'envoie QUE `{ status: 'in_transit' }`.**
> Il **n'envoie jamais** `paymentStatus` (ni aucun autre champ). Le backend
> conserve toutes ses règles (rôle voyageur, `picked_up` requis, paiement `paid`
> requis).

**Non exposés au mobile :** `release-payment`, `mark-paid`, transitions payout —
réservés à l'admin (voir §7).

## 2. Méthodes service ajoutées (`booking_service.dart`)

- `confirmPickup(bookingId, code)` → `PATCH .../confirm-pickup { code }`
- `markInTransit(bookingId)` → `PATCH .../:id { status: 'in_transit' }`
  (**jamais** `paymentStatus`)
- `confirmDelivery(bookingId, code)` → `PATCH .../confirm-delivery { code }`
- `cancelBooking(bookingId)` → `PATCH .../cancel`
- `cancelBookingWithRefund(bookingId)` → `PATCH .../cancel-with-refund`

Chaque méthode renvoie la réservation mise à jour (`Booking.fromJson` de la
réponse) ou, si le backend ne renvoie pas d'objet exploitable, **rafraîchit via
`GET /bookings/:id`** (`_bookingFrom`). Les `ApiException` **remontent** à l'UI
qui affiche un message clair. **Le code OTP n'est jamais journalisé ni stocké.**

## 3. Rôles et conditions d'affichage (miroir strict du web)

| Action | Condition | Rôle |
|---|---|---|
| Confirmer prise en charge | `status == accepted` **et** `paymentStatus == paid` | **voyageur** |
| Déclarer en transit | `status == picked_up` **et** `paymentStatus == paid` | **voyageur** |
| Confirmer livraison | `status == in_transit` **et** `paymentStatus == paid` | **voyageur** |
| Annuler | `status ∈ {pending, accepted}` **et** `paymentStatus != paid` | sender **ou** traveler |
| Annuler + rembourser | `status ∈ {pending, accepted}` **et** `paymentStatus == paid` | sender **ou** traveler |
| Voir les codes | `paymentCode` présents | **expéditeur uniquement** |

Annulation simple et annulation+remboursement sont **mutuellement exclusives**
(selon `paymentStatus`). Les conditions sont calculées uniquement à partir des
champs déjà exposés par le modèle (`status`, `paymentStatus`, `senderId`,
`travelerId`) — `booking.dart` (dans `shared/models/`) n'a **pas** été modifié
(hors périmètre).

## 4. Flux voyageur complet (bout en bout)

Parcours nominal, **entièrement réalisable depuis le mobile** :

```
accepted + paid   → confirm-pickup (code OTP)  → picked_up
picked_up + paid  → déclarer en transit         → in_transit
in_transit + paid → confirm-delivery (code OTP) → delivered
```

**Pickup / delivery (OTP) :**
1. Le voyageur tape « Confirmer la prise en charge » / « Confirmer la livraison ».
2. Un **dialogue OTP** s'ouvre : champ **6 chiffres** (clavier numérique,
   `digitsOnly`, `maxLength 6`). Le bouton « Confirmer » reste **désactivé** tant
   que le code n'a pas exactement 6 chiffres → bloque un code vide ou mal formé.
3. À la validation : appel `confirm-pickup` / `confirm-delivery` avec `{ code }`,
   indicateur de chargement, **anti double-tap** (`_busy`).

**Déclarer en transit :**
1. Bouton « Déclarer en transit » (voyageur, `picked_up`, payé).
2. **Dialogue de confirmation** avant l'appel.
3. Appel `PATCH /bookings/:id` avec **uniquement** `{ status: 'in_transit' }` —
   **jamais** `paymentStatus`. Chargement + anti double-tap.

**Commun (toutes les actions) :**
- Succès → **rafraîchit** `bookingDetailProvider` + `myBookingsProvider`,
  SnackBar de succès ; la **timeline/statut** reflètent le nouvel état.
- Erreur backend (code invalide, mauvais statut, déjà confirmé, transition
  refusée) → message clair (message backend via `ApiException`), aucun crash,
  aucune progression locale.

**Aucune étape n'est marquée localement** : l'état ne change que si le backend a
accepté l'action puis renvoyé/rafraîchi la réservation.

## 5. Flux annulation

- **Annuler** (non payé) / **Annuler + rembourser** (payé) → **dialogue de
  confirmation** avant l'appel, puis même cycle (loading, refresh, SnackBar,
  gestion d'erreur, anti double-tap).
- La distinction payé/non payé décide de l'endpoint, en cohérence avec les
  règles backend/web (le backend refuse une annulation incohérente : le message
  d'erreur est alors affiché tel quel).

## 6. Sécurité OTP & confidentialité

- Code **jamais journalisé** (aucun `print`/log), **jamais stocké** (contrôleur
  local jeté à la fermeture du dialogue).
- Validation locale minimale (6 chiffres) **avant** appel — l'autorité reste le
  backend (égalité stricte du code, rôle voyageur, statut, paiement).
- **Codes affichés au seul expéditeur**, avec consigne explicite : « Communiquez
  chaque code au voyageur uniquement au bon moment. » Le voyageur ne voit pas les
  codes sur son écran : il les **saisit**.
- Messages d'erreur **génériques/backend** (pas de donnée sensible).

## 7. Pourquoi `release-payment` n'est pas exposé côté mobile

`release-payment` est **admin only** côté backend
(`validateBookingReleaseAccess` : 403 hors admin ; exige `delivered` + `paid` ;
crée un payout `PAYABLE`, aucun virement automatique). L'exposer au mobile serait
inutile (403 garanti) et trompeur. Le mobile ne propose donc **aucun** bouton
release-payment / mark-paid / payout / « forcer livré ». La libération des fonds
et la gestion des payouts restent du ressort de l'**admin**.

## 8. Tests effectués

`test/booking_tracking_test.dart` (service, faux `ApiClient`) :
- `confirmPickup` / `confirmDelivery` → bon endpoint + `{ code }` ;
- `markInTransit` → `PATCH /bookings/:id` avec **uniquement** `{ status:
  'in_transit' }` ; vérifie que **`paymentStatus` n'est jamais transmis** ;
- fallback `GET /:id` si la réponse n'est pas exploitable ;
- `cancelBooking` (sans body) / `cancelBookingWithRefund` → bons endpoints ;
- erreur backend → `ApiException` propagée ;
- surface publique du service (aucun release-payment).

`test/booking_tracking_widget_test.dart` (widget, session + service injectés) :
- bouton pickup visible (voyageur + accepted + payé), masqué sinon (non payé) ;
- **bouton « Déclarer en transit »** visible (voyageur + picked_up + payé),
  absent pour l'expéditeur, absent si non payé, absent si statut ≠ picked_up ;
- « Déclarer en transit » → **un seul** appel `markInTransit` + refresh + message
  succès (anti double-tap) ; erreur backend → message clair ;
- bouton delivery visible (voyageur + in_transit) ;
- expéditeur ne voit pas les boutons voyageur ;
- **aucun** bouton release-payment/payout ;
- annulation simple (non payé) vs annulation+remboursement (payé) ;
- OTP : « Confirmer » désactivé si code vide/< 6 chiffres → aucun appel ;
- OTP valide (6 chiffres) → un seul appel `confirmPickup` + message succès
  (anti double-tap) ;
- erreur backend « code invalide » → message clair, pas de crash ;
- aucun crash / aucune action pour un non-participant.

**Total mobile : 123/123 tests** (114 → 123, +9 pour le in_transit). Mocks/fakes
uniquement, aucun réseau réel, aucune livraison réelle confirmée.

## 9. Limites restantes

- Le parcours voyageur `accepted → picked_up → in_transit → delivered` est
  désormais **complet et réalisable de bout en bout depuis le mobile**.
- Le mobile **n'envoie jamais `paymentStatus`** (ni via `markInTransit`, ni
  ailleurs) : la modification du statut de paiement reste hors périmètre mobile.
- Pas de preuve **photo/signature/GPS** (contrat inexistant) → **86-D / 86-E**.
- Pas d'ouverture/suivi de **litige** depuis le mobile → **86-F**.
- Horodatages `pickupConfirmedAt` / `deliveryConfirmedAt` non affichés (modèle
  `booking.dart` hors périmètre de modification).

## 10. Prochaine phase recommandée

**PHASE 86-C — QA sécurité tracking mobile** : rôles, double confirmation,
transitions incohérentes, erreurs réseau, confirmation qu'aucune action admin
n'est exposée, et vérification que le mobile ne transmet jamais `paymentStatus`.
