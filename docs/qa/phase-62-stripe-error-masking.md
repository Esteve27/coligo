# ColiGo — PHASE 62 : masquage des erreurs Stripe brutes côté client

**Date :** 2026-07-18
**Nature :** masquage des erreurs Stripe techniques au client + **log serveur
contrôlé**, **sans changement de logique paiement**.
**Builds :** backend ✅ · web ✅ · admin ✅.

> Dernier point ouvert de la checklist pré-production : « Erreurs Stripe brutes
> non masquées côté client ». Corrigé ici avant staging/Flutter.

---

## 1. Cause

Les 5 appels au SDK Stripe dans `PaymentsService` n'étaient **pas encapsulés** :
une erreur Stripe (`StripeInvalidRequestError`, réseau, rate limit…) remontait
telle quelle au client. Le web/admin affichent le `message` renvoyé par le
backend → le message technique Stripe apparaissait à l'utilisateur.

**Preuve (PHASE 61)** : `confirm-checkout-session` avec `sessionId:"123"`
renvoyait **`No such checkout.session: 123`**.

## 2. Risques avant correction

| Fichier | Route | Risque | Exemple d'erreur brute |
|---|---|---|---|
| `payments.service.ts` | `confirm-checkout-session` | `sessions.retrieve` non protégé | `No such checkout.session: cs_…` |
| `payments.service.ts` | `create-checkout-session` / `initiate` | `sessions.create` non protégé | erreur API Stripe brute |
| `payments.service.ts` | `refund` (bookingId) | `refunds.create` non protégé | `No such payment_intent: pi_…` |
| `payments.service.ts` | litige `refund_sender` | `refunds.create` non protégé | idem |
| `payments.service.ts` | litige `partial_refund` | `refunds.create` non protégé | idem |
| `payments.service.ts` | `webhook` | message d'échec de signature interpolé | `Signature Stripe invalide : No signatures found…` |
| `web/src/lib/api.ts` | toutes pages paiement | affiche `error.message` brut | fragment Stripe à l'écran |
| `admin/src/lib/api.ts` | payments/payouts/disputes | affiche `String(message)` brut | idem |

Aucun secret (`sk_`, `whsec_`) n'était affiché, mais des **détails techniques**
(ids `pi_`/`cs_`, noms d'objets, `requestId`) pouvaient fuiter.

## 3. Stratégie retenue

- **Backend = source du masquage.** Chaque appel SDK Stripe est encapsulé dans un
  `try/catch` **étroit** appelant un helper privé `failStripe(...)` :
  - **log serveur contrôlé** (niveau ERROR) — uniquement `type`, `code`,
    `decline_code`, `statusCode`, `requestId` + contexte ColiGo
    (`bookingId`/`paymentId`/`sessionId`). **Jamais** de secret, stack, payload,
    ni objet Stripe complet.
  - **exception NestJS propre** avec message générique :
    `StripeInvalidRequestError` → **400** ; autres (API/réseau/rate limit) →
    **503 ServiceUnavailable**.
  - **ré-émet** les exceptions métier déjà propres (`BadRequest`/`NotFound`/
    `Forbidden`) sans les masquer.
- **Frontend = défense en profondeur.** Un détecteur `looksLikeRawStripeError`
  (marqueurs présents **uniquement** dans du Stripe brut : `no such `,
  `checkout.session`, `payment_intent`, `pi_`, `cs_`, `sk_`, `whsec_`,
  `requestid`, `stripeinvalidrequest`, `stripeerror`) remplace tout message
  résiduel par un message propre. **Ne touche pas** aux messages métier ColiGo
  (« Le paiement Stripe n'est pas encore confirmé », « Aucun PaymentIntent
  Stripe… » ne contiennent aucun de ces fragments).

## 4. Fichiers modifiés

| Fichier | Changement |
|---|---|
| `apps/backend/api/src/modules/payments/payments.service.ts` | helpers `asStripeError` + `failStripe` ; 5 appels Stripe encapsulés ; webhook : message générique (plus de `error.message`) ; `Logger` ajouté |
| `apps/web/src/lib/api.ts` | `looksLikeRawStripeError` + garde dans `getFriendlyApiErrorMessage` |
| `apps/admin/src/lib/api.ts` | `looksLikeRawStripeError` + garde dans `extractApiErrorMessage` |

Aucune modification de montants, statuts, payout, refund, pricing, matching, KYC.

## 5. Messages utilisateur

| Opération | Message affiché |
|---|---|
| Création Checkout échouée | « Impossible de préparer le paiement pour le moment. Réessayez dans quelques minutes. » |
| Confirmation Checkout échouée | « Le paiement n'a pas pu être confirmé pour le moment. Vérifiez votre réservation ou réessayez. » |
| Remboursement échoué (complet/litige/partiel) | « Le remboursement n'a pas pu être effectué pour le moment. Réessayez ou contactez le support. » |
| Webhook (signature) | « Signature Stripe manquante. » / « Signature Stripe invalide. » (400, jamais de détail) |
| Admin (message brut résiduel) | « Une erreur est survenue lors de l'opération de paiement. Réessayez ou consultez les logs serveur. » |

> `release` (libération) : aucun appel Stripe direct (crée un payout interne), donc
> pas de message Stripe à masquer ; ses erreurs sont métier (« … tant que le
> paiement n'est pas validé »).

## 6. Logs conservés côté backend (exemple réel)

```
ERROR [PaymentsService] Stripe error [type=StripeInvalidRequestError
  code=resource_missing decline=- status=404 requestId=req_wNJCiQ283edl42]
  op=checkout.sessions.retrieve bookingId=- paymentId=- sessionId=123
WARN  [PaymentsService] Stripe webhook signature verification failed
  [type=StripeSignatureVerificationError status=-]
```
`requestId` est **journalisé serveur** (débogage) mais **jamais renvoyé au
client**.

## 7. Tests runtime effectués

Backend rebuild + redémarré. **Compte jetable** authentifié, supprimé après
(base = 10 comptes, état PHASE 59). Aucun paiement/carte/`mark-paid`.

| Test | Attendu | Obtenu |
|---|---|---|
| `confirm-checkout-session {sessionId:"123"}` | 400 propre, pas de leak | **400** « Le paiement n'a pas pu être confirmé… » ✅ (était `No such checkout.session: 123`) |
| `confirm-checkout-session {sessionId:"cs_invalid_xyz_000"}` | 400 propre | **400** message propre ✅ |
| `confirm-checkout-session {}` | 400 validation métier | **400** DTO (sessionId requis) ✅ (préservé) |
| `create-checkout-session {bookingId:<uuid inexistant>}` | 404 métier | **404** « Booking introuvable » ✅ |
| `initiate` / `refund` / `release` (uuid inexistant) | 404 métier | **404** « Booking introuvable » ✅ |
| webhook **sans** signature | 400 propre | **400** « Signature Stripe manquante. » ✅ |
| webhook **signature invalide** | 400 propre, pas de secret | **400** « Signature Stripe invalide. » ✅ |
| Scan des réponses (`No such`, `checkout.session`, `payment_intent`, `sk_`, `whsec_`, `pi_`, `cs_`, `StripeInvalid`, stack) | aucun | **aucun marqueur** ✅ |

## 8. Non testé runtime (justifié)

- **Échecs Stripe sur `create`/`refunds.create` réels** : non provoqués (exige un
  paiement/PaymentIntent Stripe réel, hors périmètre — règles 3-4). Le masquage
  utilise le **même helper `failStripe`** que le chemin `retrieve` prouvé ; le
  comportement est identique. Le cycle succès reste couvert par PHASES 56-58.

## 9. Limites restantes

- Le helper renvoie **503** pour les erreurs Stripe non liées à l'input (réseau,
  rate limit) : le client voit un message générique « réessayez ».
- Les **paramètres d'URL** mal formés (path) peuvent encore produire un 500 (hors
  périmètre, cf. PHASE 61 §9).
- Pas de filtre d'exception global : le masquage est **local au module
  payments** (le seul appelant Stripe).

## 10. Impact mobile

Le contrat d'erreur est clarifié (voir
[`../mobile/mobile-api-contract.md`](../mobile/mobile-api-contract.md)) : les
échecs Stripe renvoient un **message générique** + **400** (input) ou **503**
(indisponibilité), jamais de détail technique. Flutter doit afficher le `message`
tel quel (déjà propre) et traiter **503** comme « réessayer plus tard ».

## 11. Statut

✅ **PHASE 62 validée.** Erreurs Stripe masquées côté client (backend + garde
front), logs techniques conservés côté serveur, webhook/refund/release/BUG-12
intacts, builds verts, base propre. **Dernier point visible de la checklist
pré-production levé.**
