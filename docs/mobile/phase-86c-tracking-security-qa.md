# PHASE 86-C — QA sécurité & robustesse tracking mobile

**Date :** 2026-07-22 · **Base :** commit `6602f74` (`feat(mobile): add delivery
tracking actions`). **Périmètre :** `apps/mobile` uniquement. **Aucun endpoint
inventé, aucun contrat API modifié, backend/web/admin intacts, aucun
release-payment exposé, aucun `paymentStatus` envoyé par le mobile, aucun secret
touché, rien commité.**

## Objectif

QA ciblée des actions tracking mobile (86-B/86-B-FIX) : rôles, statuts, OTP,
annulation, double-tap, erreurs backend, refresh, absence de `release-payment` et
absence d'envoi de `paymentStatus`, avant preuves avancées / litiges / QA globale.

---

## 1. Points QA vérifiés

| Point | État |
|---|---|
| `confirmPickup` → `PATCH .../confirm-pickup` avec **`{ code }`** uniquement | ✅ |
| `confirmDelivery` → `PATCH .../confirm-delivery` avec **`{ code }`** uniquement | ✅ |
| `markInTransit` → `PATCH /bookings/:id` avec **`{ status: 'in_transit' }`** uniquement | ✅ |
| `cancelBooking` → `PATCH .../cancel` **sans body** | ✅ |
| `cancelBookingWithRefund` → `PATCH .../cancel-with-refund` **sans body** | ✅ |
| **Aucun payload mobile ne contient `paymentStatus`** | ✅ (test dédié) |
| Aucun endpoint `release-payment` appelé/exposé | ✅ |
| Aucun endpoint `mark-paid` / payout appelé/exposé | ✅ |
| Codes OTP jamais loggés, jamais stockés | ✅ |
| Codes visibles **au seul expéditeur** | ✅ (test détail) |
| Boutons voyageur visibles seulement dans les bons statuts | ✅ |
| Boutons expéditeur limités à l'affichage des codes | ✅ |
| Aucune action en `delivered` / `cancelled` / `disputed` | ✅ (tests dédiés) |
| Erreurs backend affichées clairement (SnackBar) | ✅ |
| Double-tap impossible (buttons `_busy` + dialogues gardés) | ✅ **(durci)** |
| Refresh réservation (détail + liste) après succès | ✅ |
| Aucun crash si booking partiel / champs null | ✅ |

## 2. Problèmes trouvés

Un seul point de robustesse (le reste était déjà conforme) :

- **Double-pop potentiel des dialogues.** Un second tap très rapide sur le bouton
  « Confirmer » d'un dialogue (OTP ou confirmation) pouvait déclencher un second
  `Navigator.pop` et **dépiler la route parente** (glitch de navigation). Aucun
  double **appel service** n'en résultait (le `Future` du dialogue ne se résout
  qu'une fois, et le chemin principal est déjà gardé par `_busy`), mais le
  comportement méritait d'être rendu déterministe.

## 3. Corrections effectuées (dans le périmètre autorisé)

- `widgets/tracking_actions.dart` :
  - **`_OtpDialog`** : garde `_submitted` → le code n'est renvoyé **qu'une seule
    fois** (`_submit`), même en double-tap.
  - **`_ConfirmDialog`** (nouveau, remplace l'`AlertDialog` inline) : garde
    `_answered` → une seule réponse renvoyée, même en double-tap.
- Aucune autre correction applicative : conditions d'affichage, validation OTP,
  anti double-tap principal (`_busy`), messages d'erreur, refresh et null-safety
  étaient déjà conformes.

**Aucune modification** de `paymentStatus` mobile, de `release-payment`, d'endpoint,
de contrat, ni d'UI globale.

## 4. Rôles confirmés

**Expéditeur :** voit `pickupCode`/`deliveryCode` si présents (avec consigne) ;
**ne voit pas** confirm-pickup / mark-in-transit / confirm-delivery ; **ne voit
jamais** release-payment. Peut annuler (selon statut/paiement).

**Voyageur :** confirm-pickup (accepted+paid), mark-in-transit (picked_up+paid),
confirm-delivery (in_transit+paid) ; **rien** si non payé ou en état terminal ;
ne voit pas les codes (il les saisit).

## 5. Statuts confirmés

| Statut | Actions voyageur | Annulation |
|---|---|---|
| `accepted` + paid | confirm-pickup | annuler+rembourser |
| `picked_up` + paid | déclarer en transit | — |
| `in_transit` + paid | confirm-delivery | — |
| `pending`/`accepted` + non payé | — | annuler |
| `delivered` / `cancelled` / `disputed` | **aucune** | **aucune** |

Transitions et règles finales restent **imposées par le backend** ; le mobile
n'affiche que ce qui est cohérent et n'invente rien.

## 6. OTP confirmé

- Champ **6 chiffres** : `keyboardType: number`, `FilteringTextInputFormatter.
  digitsOnly`, `maxLength: 6` → **> 6 impossible**, **non numérique bloqué**.
- Bouton « Confirmer » **désactivé** tant que le code n'est pas exactement 6
  chiffres → code vide / < 6 / non numérique = aucun appel.
- Succès → ferme le dialogue + refresh + SnackBar succès.
- Erreur backend (« code invalide ») → message clair, **aucun crash**.
- **Double-tap** sur « Confirmer » → **un seul** appel (garde `_submitted`).
- Code **jamais journalisé ni stocké** (contrôleur local jeté à la fermeture).

## 7. Annulation confirmée

- Participant + `{pending,accepted}` + non payé → **annuler** (`cancel`).
- Participant + `{pending,accepted}` + payé → **annuler + rembourser**
  (`cancel-with-refund`).
- États terminaux → aucune annulation.
- **Dialogue de confirmation** avant l'appel ; erreur backend affichée ;
  double-tap → un seul appel (garde `_answered`).

## 8. Sécurité / confidentialité

- Aucun `print`/log de code OTP ni de payload sensible.
- Messages d'erreur **génériques / backend** (pas de donnée sensible).
- Navigation en **liste blanche** de statuts ; aucune action dangereuse en état
  terminal ; aucune action admin (release/mark-paid/payout) exposée.
- **Le mobile n'envoie jamais `paymentStatus`** : `markInTransit` transmet
  strictement `{ status: 'in_transit' }` (clé unique vérifiée par test).

## 9. Absence de `release-payment` mobile

Aucune méthode service ni bouton `release-payment` / `mark-paid` / payout. La
libération des fonds reste **admin only** côté backend (`validateBookingRelease
Access`). Test dédié sur la surface publique du service + tests widget vérifiant
l'absence de tout libellé « Libérer » / « payout ».

## 10. Absence de `paymentStatus` mobile

Vérifié à deux niveaux :
- **Service** : `markInTransit` → `body.keys == ['status']`,
  `containsKey('paymentStatus') == false` ; `cancel` / `cancel-with-refund` →
  body `null`.
- **Aucune** autre méthode mobile ne construit un payload contenant
  `paymentStatus`.

## 11. Tests ajoutés / renforcés

- `test/booking_tracking_test.dart` : assertion **cancel-with-refund sans body**
  (aucun `paymentStatus`).
- `test/booking_tracking_widget_test.dart` (+12) :
  - aucune action tracking (voyageur) et aucune annulation (expéditeur) en
    `delivered` / `cancelled` / `disputed` ;
  - OTP : code non numérique → « Confirmer » désactivé, aucun appel ;
  - OTP : champ borné à 6 chiffres (`maxLength`, `digitsOnly`, clavier numérique) ;
  - **double-tap** OTP confirmer → un seul `confirmPickup` ;
  - confirm-delivery (in_transit) → un seul `confirmDelivery` + message succès ;
  - **double-tap** « Déclarer en transit » (confirm) → un seul `markInTransit` ;
  - **double-tap** annulation (confirm) → un seul `cancelBooking`.
- `test/booking_codes_visibility_test.dart` (+2, nouveau) :
  - expéditeur voit « Vos codes de suivi » + les codes ;
  - voyageur ne voit **pas** les codes.

**Total mobile : 137/137 tests** (123 → 137, +14). Mocks/fakes uniquement, aucun
réseau réel, aucune livraison réelle confirmée.

## 12. Limites restantes

- Pas de preuve **photo / signature / GPS** (contrat inexistant) → **86-D / 86-E**.
- Pas d'ouverture/suivi de **litige** depuis le mobile → **86-F**.
- Horodatages `pickupConfirmedAt` / `deliveryConfirmedAt` non affichés (modèle
  `booking.dart`, hors périmètre).
- Le durcissement backend du champ `paymentStatus` (risque relevé en 86-A §1.8)
  reste une phase **backend** dédiée.

## 13. Prochaine phase recommandée

- **PHASE 86-D — Preuves de livraison (photo/signature)** : **backend d'abord**
  (nouveaux champs/endpoints), puis mobile.
- Puis **86-E (GPS)** et **86-F (litiges livraison mobile)** si nécessaires.
- En parallèle (backend) : durcissement `update`/`paymentStatus` (86-A §1.8).
