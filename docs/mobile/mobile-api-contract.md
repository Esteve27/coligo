# ColiGo — Contrat API mobile (v0 — PHASE 50-1)

**Date :** 2026-07-16 · **Mis à jour :** PHASE 50-2 (corrections BUG-01/02/03)
**Statut :** premier contrat, **à figer avant le développement Flutter**.
**Source :** routes réelles lues dans `apps/backend/api/src` + vérifications
runtime des sessions QA ([`docs/qa/manual-qa-run.md`](../qa/manual-qa-run.md)).

> **Honnêteté du document.** Chaque endpoint porte un marqueur :
> - ✅ **vérifié** — appelé réellement pendant la session QA du 2026-07-16 ;
> - 🧪 **à tester** — la route existe dans le code, mais n'a pas été exercée ;
> - ❓ **à confirmer** — comportement ou payload incertain ;
> - ❌ **manquant** — nécessaire au mobile, **n'existe pas** aujourd'hui.
>
> Aucun endpoint de ce document n'a été inventé. Ce qui manque est listé en
> §O « API gaps pour mobile ».

---

## 🔑 Règle produit figée — COMPTE UNIQUE (PHASE 64-B) — à lire avant Flutter

**ColiGo utilise UN SEUL compte utilisateur.** Il n'existe PAS de « compte
expéditeur » ni de « compte voyageur » séparés.

- Un même compte peut **envoyer des colis** ET **publier des trajets**.
- `sender` / `traveler` sont des **rôles transactionnels** (la position d'un
  utilisateur dans une réservation donnée), **jamais des types de comptes**. Un
  même utilisateur est `senderId` sur certaines réservations et `travelerId` sur
  d'autres.
- Le champ `role` de l'utilisateur ne sert qu'à distinguer **admin** vs
  **utilisateur** (il n'ouvre aucune capacité exclusive côté métier).
- **Le mobile NE DOIT PAS** proposer de créer deux comptes, ni demander
  « êtes-vous expéditeur ou voyageur ? » à l'inscription. `POST /auth/register`
  n'exige plus de `role` (défaut `sender`, champ ignoré fonctionnellement).

**Deux actions principales, un seul compte :**
1. **Envoyer un colis** → `POST /parcels` puis le flux de réservation.
2. **Publier un trajet** → `POST /trips` (exige seulement une **identité KYC
   vérifiée** — garde-fou de sécurité pour transporter, PAS un type de compte).

**Navigation mobile recommandée :** `Accueil` · `Mes colis` · `Mes trajets` ·
`Messages` · `Compte`. Un éventuel sélecteur « Envois / Trajets » est un **filtre
d'affichage** (jamais une permission ni un profil séparé).

**Garde-fous conservés (par compte, pas par type de compte) :**
- Publier/gérer un trajet, accepter/livrer une réservation, recevoir un
  payout → **KYC requis** (403 `TRAVELER_KYC_REQUIRED` sinon).
- `GET /payouts` et `GET /payments/me/wallet` sont accessibles à **tout** compte
  et scopés par `travelerId` (solde à zéro si aucun gain).

---

## ✅ État après PHASE 50-4 — à lire avant tout développement Flutter

**Mise à jour PHASE 50-4 (2026-07-16) — BUG-06 corrigé, marketplace exercée.**

> ### `POST /bookings` fonctionne — **201** (était 500)
>
> **BUG-06 est corrigé** et le **verrou de capacité est conservé** (prouvé par un
> test de concurrence : 2 réservations simultanées de 6 kg sur 10 kg → une 201,
> une 400, capacité finale 4, **aucune surréservation**).
>
> **Désormais vérifiés au runtime :** réservation, messagerie, litiges, support,
> notifications, KYC, colis, trajets, matching, auth, profil.
>
> ### ✅ Cycle financier VALIDÉ de bout en bout (PHASE 52-2)
>
> Un **vrai paiement Stripe test** a été complété dans un navigateur. Chaîne
> prouvée : `accepted` → Checkout → `confirm-checkout-session` → **`paid`** →
> `confirm-pickup` → `in_transit` → `confirm-delivery` → **`release`** → payout
> **`PAYABLE` → `PROCESSING` → `PAID`**.
> Preuve : `metadata.simulation = false`, `providerPaymentIntentId = pi_3Tu5z8…`,
> Stripe `payment_status: paid` / `livemode: false`.
>
> ⚠️ **Le payout est `manual_external`** — une **constatation administrative**,
> **pas** un transfert Stripe Connect. Aucun virement automatique n'existe.
>
> ✅ **BUG-11 corrigé (52-3)** : `availableUsd` déduit désormais les payouts versés
> et en traitement (`max(releasedUsd − paidOutUsd − payoutProcessingUsd, 0)`).
> Nouveaux champs : `paidOutUsd`, `payoutProcessingUsd`, `payoutPayableUsd`.
> ⚠️ **`releasedUsd` reste un cumul historique** — ne pas l'afficher comme solde.
>
> **Restent non vérifiés :** refund, partial refund, litige financier (exigent une
> réservation payée séparée) et **webhook** (Stripe CLI absente).
>
> **Vous pouvez coder** : auth, profil, KYC, colis, trajets, matching,
> **réservation**, messagerie, support, notifications, litiges.
> **Attendez** pour : l'écran de **paiement** et le **wallet voyageur**.

**Les deux blocages de PHASE 50-2 sont levés :**

1. ✅ **`POST /auth/register` accepte désormais `role`**, limité à `sender` ou
   `traveler` (défaut `sender`, `admin` rejeté en 400). Vérifié au runtime.
2. ✅ **Le rôle `traveler` est choisi à l'inscription.** Vérifié au runtime
   (réponse **et** JWT).

**Ce qui conditionne encore le parcours voyageur :**

- 🔒 **Publier un trajet exige un compte KYC vérifié** — règle métier volontaire
  (`TRAVELER_KYC_REQUIRED`, HTTP **403**), **pas un bug**. ✅ **Confirmé de bout en
  bout en 50-3** : après approbation KYC par un admin, le même voyageur publie son
  trajet (**201**). La règle et sa levée sont donc toutes deux vérifiées.
  Un voyageur non vérifié reçoit :
  ```json
  {"code":"TRAVELER_KYC_REQUIRED","status":"active",
   "message":"Votre identité doit être vérifiée avant de proposer un trajet.",
   "action":"GO_TO_KYC","kycUrl":"/kyc"}
  ```
  **Le mobile doit gérer ce cas explicitement** : détecter `code` /
  `action: "GO_TO_KYC"` et rediriger vers le parcours KYC plutôt qu'afficher une
  erreur brute. C'est un **écran obligatoire** du tunnel voyageur.
- ⚠️ **Le cycle trajet → matching → réservation → paiement n'a toujours jamais été
  validé en runtime** (il faut un voyageur KYC-approuvé, donc une review admin).
  Tous les statuts 🧪 de ce document restent à confirmer.

---

## A. Base API

| Élément | Valeur |
|---|---|
| Base URL locale (émulateur Android) | `http://10.0.2.2:4000/api/v1` |
| Base URL locale (iOS / desktop) | `http://localhost:4000/api/v1` |
| Base URL staging | ❌ **à configurer** — n'existe pas encore |
| Préfixe | **`/api/v1`** — obligatoire ✅ (sans lui : 404) |
| Format | JSON (`Content-Type: application/json`) |
| Auth | `Authorization: Bearer <accessToken>` ✅ |
| Documentation | Swagger sur `http://localhost:4000/api/docs` (**hors** `/api/v1`) |

- **CORS** : `localhost:3000` / `3001` en dev. Sans objet pour une app native
  (pas de navigateur), mais **bloquant pour Flutter Web** ❓.
- **Rate limiting** : global `100 req / 60 s` ; `POST /auth/register` et
  `/auth/login` limités à **5 req / 60 s** → prévoir la gestion du **429**.
- **Codes de succès** : NestJS renvoie **201** sur tout `POST` réussi, y compris
  `POST /auth/login` ✅. **Ne jamais tester `statusCode == 200` sur un POST.**

### Gestion 401 / 403

- **401** — token absent, invalide ou expiré (`Token manquant`,
  `Token invalide ou expiré`) → purger le token, retour à l'écran de connexion.
- **403** — authentifié mais non autorisé → message « accès refusé », **sans**
  déconnexion.
- ✅ **Sémantique 400/403 harmonisée (BUG-03 + BUG-08, PHASES 50-2 et 50-4)** —
  état réel **vérifié au runtime** :

  | Cas | Code |
  |---|---|
  | `PATCH` / `DELETE` colis d'autrui | **403** ✅ |
  | `POST /parcels` pour le compte d'autrui | **403** ✅ |
  | `POST /trips` par un `sender` (rôle) | **403** ✅ |
  | `PATCH` / `DELETE` trajet d'autrui | **403** ✅ |
  | Paiement par un non-expéditeur | **403** ✅ |
  | Avancer le statut de livraison sans être le voyageur | **403** ✅ |
  | Capacité insuffisante / réservation non acceptée / payout prématuré | **400** (métier) ✅ |
  | Ressource inexistante | **404** ✅ |

  **La règle est désormais fiable :** **403** = authentifié mais interdit ·
  **400** = payload invalide **ou règle métier non satisfaite** · **404** =
  absent. Un intercepteur Flutter peut s'y fier.

  ⚠️ **Nuance persistante :** un **400** peut signifier « corrige ton formulaire »
  **ou** « l'état métier ne le permet pas encore » (ex. réservation pas encore
  acceptée). **Afficher le `message` de l'API** plutôt qu'un texte générique
  déduit du seul code HTTP.

---

## B. Auth mobile

### `POST /auth/register` ✅ vérifié

```json
{
  "firstName": "QA",            // requis, max 80
  "lastName": "Phase50",        // requis, max 80
  "email": "user@example.com",  // requis, email valide
  "password": "QaPhase50!2026", // requis, min 8, max 128
  "role": "sender",             // optionnel — "sender" | "traveler" UNIQUEMENT
  "phone": "+15145550000",      // optionnel, max 30
  "country": "Canada",          // optionnel, défaut "Canada"
  "city": "Montreal"            // optionnel, défaut "Quebec"
}
```

**Réponse `201`** — `{ "user": { ... }, "accessToken": "<JWT>" }`.
`user` ne contient **jamais** `passwordHash` ✅. `trustScore` `50`,
`trustLevel` `"bronze"`.

### Le champ `role` (PHASE 50-2) ✅ vérifié

| Valeur envoyée | Résultat | Vérifié |
|---|---|---|
| `"sender"` | compte `sender` — **201** | ✅ |
| `"traveler"` | compte `traveler` — **201** | ✅ |
| *absent* | défaut **`sender`** — 201 | ✅ |
| `"admin"` | **400** `Le rôle doit être « sender » ou « traveler ».` | ✅ |
| `"recipient"` | **400** (même message) | ✅ |
| `"ADMIN"` | **400** — la casse ne contourne rien | ✅ |

> **`admin` est strictement interdit à l'inscription publique.** Un compte
> d'administration ne se crée jamais via l'API publique. Double barrière :
> validation `@IsIn` dans le DTO **et** conversion défensive côté service.
> **L'app mobile ne doit proposer que « Expéditeur » / « Voyageur ».**

**Erreurs :** `409` email déjà utilisé · `400` validation (dont rôle invalide) ·
`429` > 5/min.

> **Note mobile (toujours critique).** ❌ **N'envoyez aucun champ non listé.** La
> `ValidationPipe` reste en `forbidNonWhitelisted` : tout champ inconnu ⇒ **400**.
> `role` est désormais **explicitement accepté** ; les autres (`trustScore`,
> `isKycVerified`…) restent rejetés.

### `POST /auth/login` ✅ vérifié

`{ "email": "...", "password": "..." }` → **`201`** (pas 200) avec
`{ "user": {...}, "accessToken": "<JWT>" }`. Erreurs : `401` identifiants
invalides · `429`.

### `GET /users/me` ✅ vérifié

Profil courant, sans `passwordHash`. Erreur : `401`.

### Refresh / logout ✅ **livrés (PHASE 55)**

- ✅ `register` et `login` renvoient désormais **`refreshToken`** en plus de
  `accessToken` (champ additif, rétrocompatible).
- ✅ **`POST /auth/refresh`** `{ refreshToken }` → nouveau couple
  `{ accessToken, refreshToken }`. **Rotation** : l'ancien refresh est révoqué.
- ✅ **`POST /auth/logout`** `{ refreshToken }` → révoque le refresh (idempotent).
- ✅ **`POST /auth/logout-all`** (JWT) → révoque toutes les sessions.
- Refresh token : **30 jours**, opaque, stocké **hashé** en base.
- **Access token (JWT) : toujours 7 jours** (inchangé). Le mobile doit rafraîchir
  via `/auth/refresh` avant expiration.

> **Règles mobile :** stocker le `refreshToken` en **`flutter_secure_storage`**
> (jamais `SharedPreferences`). Implémenter un intercepteur qui appelle
> `/auth/refresh` sur 401 et rejoue la requête. ⚠️ Rotation : **toujours
> remplacer** le refresh stocké par celui renvoyé. Un `logout` local doit appeler
> `/auth/logout` pour révoquer côté serveur.
>
> ⚠️ **Limite (stateless JWT) :** `logout` révoque le refresh, **pas** l'access
> token en cours (valide jusqu'à ≤ 7 j). Exception : après **suppression de
> compte**, le guard rejette l'access token immédiatement.

---

## C. Utilisateur / profil

| Méthode | Chemin | Notes | Statut |
|---|---|---|---|
| GET | `/users/me` | profil complet du porteur du token | ✅ |
| GET | `/users/public-profile/:id` | profil public, **route non protégée** ❓ | ✅ (200) |
| PATCH | `/users/:id` | mise à jour de **son** profil | ✅ |
| GET | `/users/:id` | 🧪 | 🧪 |
| GET | `/users` | **admin uniquement** → 403 pour un utilisateur normal | ✅ |

**`PATCH /users/:id` — règles vérifiées ✅ :**
- Modifiables : `firstName`, `lastName`, `phone`, `country`, `city`…
- **Silencieusement ignorés** pour un non-admin : `role`, `email`, `trustScore`,
  `isEmailVerified`, `isKycVerified`.
- ⚠️ **Note mobile importante :** ces champs sont **retirés sans erreur**. L'API
  répond **200 avec la valeur inchangée**. Le mobile doit **relire la réponse**
  et ne jamais supposer qu'un `PATCH` réussi a appliqué ce qu'il a envoyé.
- `PATCH` sur un autre utilisateur → **403** ✅.

**Trust score** : `trustScore` (0-100) et `trustLevel` (`bronze`…) sont exposés
dans `/users/me` ✅ — en lecture seule.

**KYC status** : `isKycVerified` (booléen) dans le profil ✅ ; le détail du
dossier vient de `GET /kyc/me` (§I).

---

## D. Colis

| Méthode | Chemin | Statut |
|---|---|---|
| POST | `/parcels` | ✅ 201 |
| GET | `/parcels` | ✅ 200 |
| GET | `/parcels/:id` | ✅ 200 |
| PATCH | `/parcels/:id` | ✅ (refus tiers vérifié) |
| DELETE | `/parcels/:id` | ✅ (refus tiers vérifié) |

**`POST /parcels` — corps requis (tous obligatoires sauf mention) :**

```json
{
  "senderId": "<UUID du user courant>",  // DOIT égaler l'id du token
  "title": "…",                          // max 120
  "category": "documents",               // max 60
  "description": "…",                    // max 2000
  "weightKg": 2,                         // min 0.1
  "declaredValueLocal": 100,
  "declaredValueCurrency": "CAD",
  "declaredValueUsd": 73,
  "paymentCurrency": "CAD",
  "exchangeRateFromUsd": 1.37,
  "departureCountry": "Canada",
  "departureCity": "Montreal",
  "arrivalCountry": "France",
  "arrivalCity": "Paris",
  "recipientName": "…",
  "recipientPhone": "+33600000000",
  "complianceConfirmed": true,           // DOIT valoir exactement true
  "insuranceLevel": "…",                 // optionnel (enum InsuranceLevel)
  "photoUrls": ["https://…"],            // optionnel
  "specialInstructions": "…"             // optionnel
}
```

**Réponse 201** — colis avec `status: "published"` ✅.

**Erreurs :** `400` `senderId` ≠ token (« Vous ne pouvez publier un colis que
pour votre propre compte. ») ✅ *— reste 400, voir §A* · `400`
`complianceConfirmed` ≠ `true` ✅ · `401` · **`403` sur `PATCH`/`DELETE` du colis
d'autrui** ✅ *(corrigé en PHASE 50-2)*.

> ⚠️ **Piège vérifié sur `PATCH /parcels/:id`.** Modifier un champ de contenu
> « sensible » (`title`, `category`, `description`, `specialInstructions`…) exige
> de **renvoyer `complianceConfirmed: true`** dans le même corps, sinon **400**
> « Vous devez confirmer que le colis ne contient aucun objet interdit. »
> Le formulaire mobile d'édition doit donc **réafficher et renvoyer** cette
> confirmation. *(Vérifié : sans elle → 400 ; avec elle → 200.)*

**Champs sensibles — comportement vérifié ✅ :**
- **Propriétaire / admin** : `recipientName` + `recipientPhone` **visibles**.
- **Tiers** : ces deux champs sont **totalement absents** de la réponse (pas
  masqués par une chaîne vide — la clé n'existe pas). L'objet `sender` imbriqué
  est projeté **sans email ni téléphone**.

> **Règle mobile :** traiter `recipientName`/`recipientPhone` comme **nullables**.
> Leur absence signifie « vous n'êtes pas le propriétaire », pas « donnée vide ».

**Pagination** ❌ : `GET /parcels` renvoie une liste **non paginée**. À confirmer
avant d'afficher une liste mobile (§O).

---

## E. Trajets

| Méthode | Chemin | Statut |
|---|---|---|
| POST | `/trips` | ✅ **201** (voyageur **KYC approuvé**) · 🔒 **403** si KYC non vérifié |
| GET | `/trips` | ✅ 200 |
| GET | `/trips/:id` | ✅ 200 — voyageur projeté **sans email ni téléphone** |
| PATCH | `/trips/:id` | 🧪 (exige KYC — `assertCanModifyTrip`) |
| DELETE | `/trips/:id` | 🧪 (idem) |

**Deux barrières successives sur `POST /trips` :**

1. ~~**Rôle**~~ — ✅ **levée en PHASE 50-2**. Un compte inscrit en `traveler`
   franchit désormais `account-access.service.ts:58`. *(Avant : `400 « Seul un
   voyageur peut publier un trajet. »` pour tout le monde.)*
   ⚠️ Un `sender` qui tente reçoit toujours **400** (et non 403) → **BUG-08**.
2. **KYC** — 🔒 **toujours active, par conception.** Un voyageur non vérifié reçoit
   **403 `TRAVELER_KYC_REQUIRED`** (`account-access.service.ts:78`). La même règle
   s'applique à la **modification/suppression** d'un trajet
   (`assertCanModifyTrip`). ✅ **Levée vérifiée en 50-3** : une fois le KYC
   approuvé, `POST /trips` → **201**, `status: "published"`, `availableWeightKg`
   conforme à la demande.

> **Conséquence produit pour Flutter :** le tunnel voyageur est
> **inscription → KYC → soumission → approbation admin → publication de trajet**.
> L'écran KYC n'est pas optionnel : c'est un **passage obligé** avant le premier
> trajet. À prévoir dès la conception des écrans voyageur.

Le DTO exige un **grand nombre de champs financiers pré-calculés** :
`travelerId`, `departureCountry/City`, `arrivalCountry/City`, `departureDate`,
`arrivalDate` (ISO), `availableWeightKg` (min 0.1), `pricePerKgLocal`,
`pricePerKgCurrency`, `pricePerKgUsd`, `grossAmountLocal`,
`platformCommissionRate`, `platformFeeLocal`, `travelerPayoutLocal`,
`grossAmountUsd`, `platformFeeUsd`, `travelerPayoutUsd`, `paymentCurrency`,
`exchangeRateFromUsd` ; optionnels : `acceptedCategories`, `notes`.

> ❓ **À confirmer (important pour le mobile).** Faire calculer la commission et
> le payout **par le client** est fragile et incohérent avec le principe
> « montants recalculés backend » de `critical-paths.md`. Le mobile devrait
> idéalement n'envoyer que `availableWeightKg` + `pricePerKg`. **À trancher en
> PHASE 50-2.**

**Projection voyageur** (sans email/téléphone) : 🧪 **non testé** — aucun trajet
n'a pu être créé.

---

## F. Matching

| Méthode | Chemin | Statut |
|---|---|---|
| GET | `/matching/parcel/:parcelId/suggestions` | ✅ **200 avec résultat réel** |
| GET | `/matching/trip/:tripId/suggestions` | ✅ **200** |
| GET | `/matching` · `/matching/:id` · POST `/matching` | 🧪 |

### Structure de réponse ✅ **confirmée en runtime (50-3)**

```json
[{
  "trip":   { /* objet trajet complet */ },
  "parcel": { /* objet colis — destinataire masqué si non propriétaire */ },
  "score": 100,
  "matchScore": 100,
  "isCompatible": true,
  "availableWeightKg": 20,
  "estimatedPriceUsd": 18.99,
  "reasons": {
    "sameDepartureCountry": true, "sameArrivalCountry": true,
    "sameDepartureCity": true,    "sameArrivalCity": true,
    "enoughWeight": true,         "acceptedCategory": true
  },
  "matchReasons": [
    "Pays de départ et d’arrivée compatibles", "Même ville de départ",
    "Même ville d’arrivée", "Capacité disponible suffisante", "Catégorie acceptée"
  ]
}]
```

> **Notes mobile :**
> - `score` et `matchScore` sont **redondants** (même valeur). `reasons` (objet
>   booléen, pour la logique) et `matchReasons` (tableau de chaînes **déjà
>   traduites en français**, pour l'affichage) coexistent. ⚠️ `matchReasons` n'est
>   **pas localisé** : une app multilingue devra reconstruire ses libellés à
>   partir de `reasons`.
> - **Sécurité vérifiée ✅** : demander les suggestions du colis **d'un tiers** →
>   **403**. Aucune fuite du destinataire.
> - Dans le sens **trajet → colis**, le colis est projeté **sans `recipientName`
>   ni `recipientPhone`** ✅.

**Règles de matching** (lues dans le code — ⛔ **non testées** : un seul trajet en
base) : capacité < poids ⇒ exclu · pays départ/arrivée doivent correspondre ·
trajet à date passée exclu · voyageur = expéditeur exclu.

**Prix estimé** — `COLIGO_PRICING` (`apps/backend/api/src/common/constants/pricing.constants.ts`,
aligné avec `packages/shared/src/index.ts`) :

| Constante | Valeur | Rôle réel |
|---|---|---|
| `PRICE_PER_KG_USD` | **6.99** | ⚠️ **valeur par défaut seulement** |
| `PLATFORM_FIXED_FEE_USD` | **4.99** | toujours appliquée |
| `PLATFORM_COMMISSION_RATE` | **0.15** | commission sur la part transport |

> ⚠️ **Piège vérifié en runtime — 6,99 $ n'est qu'un défaut.**
> `calculateColigoPrice(weightKg, pricePerKgUsd = 6.99)` utilise le
> **`pricePerKgUsd` du trajet** dès qu'il est fourni.
> **Constaté :** colis 2 kg sur un trajet à `pricePerKgUsd: 7` →
> `estimatedPriceUsd = 18.99` (= 2 × **7** + 4,99), et **non** 18,97
> (= 2 × 6,99 + 4,99).
>
> **Règle mobile :** ne **jamais** recalculer le prix dans Flutter — un calcul en
> dur avec 6,99 $ afficherait un **montant faux**. Afficher `estimatedPriceUsd`
> renvoyé par l'API. Ces constantes ne servent qu'à **expliquer** le prix.

---

## G. Réservations

> ✅ **BUG-06 corrigé en PHASE 50-4** — `POST /bookings` renvoie **201**.
> Section vérifiée au runtime.

| Méthode | Chemin | Statut |
|---|---|---|
| POST | `/bookings` | ✅ **201** |
| GET | `/bookings` | ✅ 200 |
| GET | `/bookings/:id` | ✅ 200 participant / **403** tiers / 200 admin |
| PATCH | `/bookings/:id` (`status`) | ✅ **200** (voyageur) · **403** (sender) |
| PATCH | `/bookings/:id/cancel` | 🧪 |
| PATCH | `/bookings/:id/cancel-with-refund` | 🧪 |
| PATCH | `/bookings/:id/confirm-pickup` | 🧪 |
| PATCH | `/bookings/:id/confirm-delivery` | 🧪 |
| PATCH | `/bookings/:id/release-payment` | 🧪 |

**Création** ✅ : `{ "parcelId": "…", "tripId": "…" }` suffit (`matchId`,
`senderId`, `travelerId` également acceptés — tous optionnels).

**Réponse `201` — valeurs réelles observées :**

```json
{
  "id": "1ab743c4-…", "status": "pending", "paymentStatus": "unpaid",
  "currency": "USD",
  "priceUsd": 18.99, "transportPriceUsd": 14, "platformFeeUsd": 7.09,
  "platformFixedFeeUsd": 4.99, "platformCommissionUsd": 2.10,
  "platformCommissionRate": 0.15, "travelerPayoutUsd": 11.90,
  "pickupCode": "…", "deliveryCode": "…"
}
```

> **Notes mobile vérifiées :**
> - **Effets de bord** : la capacité du trajet est **décrémentée** (20 → 18) et le
>   colis passe à **`booked`**. Rafraîchir ces deux écrans après réservation.
> - **Capacité insuffisante → 400** (« Le poids disponible du trajet est
>   insuffisant pour ce colis »). Protégé par un **verrou pessimiste** : en cas de
>   réservations concurrentes, une seule passe — **pas de surréservation**.
> - **Doublon** (même colis/trajet) → **400**.
> - `pickupCode` / `deliveryCode` sont générés côté serveur : à afficher au bon
>   participant au bon moment.

### Cycle de vie vérifié

**`pending` → (le voyageur accepte) → `accepted` → paiement possible**

⚠️ **Enchaînement à respecter dans l'app** : `POST /payments/.../initiate` sur une
réservation `pending` renvoie **400** (« Le paiement est autorisé seulement après
acceptation du booking »). L'écran de paiement ne doit s'ouvrir qu'une fois la
réservation **acceptée par le voyageur**.

**Qui fait quoi** (vérifié) : seul le **voyageur** peut avancer
`accepted`/`picked_up`/`in_transit`/`delivered` — un `sender` qui essaie reçoit
**403**.

**Statuts (`BookingStatus`)** : `pending` · `accepted` · `picked_up` ·
`in_transit` · `delivered` · `cancelled` · `disputed`.
**Statuts paiement (`BookingPaymentStatus`)** : `unpaid` · `pending` · `paid` ·
`released` · `refunded` · `failed`.

> **Règle mobile :** les montants sont **recalculés côté backend**. Ne jamais
> envoyer de prix depuis Flutter.

---

## H. Paiements / wallet / payouts

> ⚠️ **Partiellement vérifié (50-4).** L'**initiation** fonctionne et crée une
> **vraie session Stripe Checkout de test**. La **complétion exige un navigateur**
> → `PAID`, payouts et remboursements restent **non vérifiés**.

| Méthode | Chemin | Statut |
|---|---|---|
| GET | `/payments/me/wallet` | ✅ 200 |
| GET | `/payments` | ✅ 200 (scopé) |
| GET | `/payments/:id` | 🧪 |
| POST | `/payments/bookings/:bookingId/initiate` | ✅ **201** (réservation `accepted`) · **400** si `pending` · **403** si non-expéditeur |
| POST | `/payments/create-checkout-session` | ✅ **201** — alias de `initiate` (`{ bookingId }`) |
| POST | `/payments/confirm-checkout-session` | ✅ **201** — `{ paid: false }` si non payé · **403** si non-payeur · 🧪 cas payé |
| PATCH | `/payments/:id/mark-paid` | ✅ **débloqué en 52-1** (était 400) — **admin-only**, **hors mobile** |
| PATCH | `/payments/bookings/:id/refund` | ✅ **200 — refund Stripe réel (52-4)** · 400 si non payé · **403** tiers |
| PATCH | `/payments/bookings/:id/release` | ✅ **200 (52-2)** · 400 si livraison non confirmée · **403** non-admin |

> **`refund` ne prend AUCUN montant** — remboursement **total uniquement**. Le
> **partiel** passe exclusivement par un litige (`partialRefundUsd`). Le refund
> est refusé si le booking est `picked_up`, `in_transit`, `delivered` ou
> `disputed`. Un refund **restaure la capacité du trajet** ✅ et fait passer le
> booking en `cancelled`.
>
> ✅ **Partial refund — part voyageur ajustée (BUG-12 corrigé, PHASE 57).** Un
> remboursement partiel **réduit `travelerPayoutUsd`** (`new = max(old − refund,
> 0)`) sur le paiement **et** la réservation. Le payout créé au release utilise
> donc la part réduite. **Règle mobile :** afficher `travelerPayoutUsd` comme
> montant réellement dû (fiable après partiel) ; le wallet `pendingUsd` reflète
> la baisse.
| POST | `/payments/create-checkout-session` | 🧪 |
| POST | `/payments/confirm-checkout-session` | 🧪 |
| PATCH | `/payments/bookings/:bookingId/refund` \| `/release` | 🧪 admin |
| POST | `/payments/webhook` | Stripe → serveur, **jamais appelé par le mobile** |
| GET | `/payouts` · `/payouts/:id` | ✅ 200 (scopé par rôle) |
| PATCH | `/payouts/:id/processing` \| `/failed` | admin, **hors mobile** |
| PATCH | `/payouts/:id/mark-paid` | ✅ **débloqué en 52-1** (était **400 pour tous**) — admin, **hors mobile** · 🧪 cycle non exercé |

> 🔒 **Validation des corps de requête (PHASE 61).** Ces endpoints valident
> désormais leur corps via des DTO class-validator (la ValidationPipe globale est
> en `whitelist` + `forbidNonWhitelisted`). **Règle mobile : n'envoyer que les
> champs listés, aucun champ en trop** (sinon **400 « property X should not
> exist »**). Corps attendus :
> - `POST /payments/bookings/:bookingId/initiate` → `{ platform?: 'web' | 'mobile' }` (défaut `web`). Corps vide accepté.
> - `POST /payments/create-checkout-session` → `{ bookingId: uuid, platform?: 'web' | 'mobile' }`. `bookingId` **uuid obligatoire** (400 « must be a UUID » sinon ; auparavant 500).
> - `POST /payments/confirm-checkout-session` → `{ sessionId: string }` (obligatoire).
> - `PATCH /bookings/:id/confirm-pickup` \| `/confirm-delivery` → `{ code: string }` (le code vide reste refusé par le service : « Le code de ... est obligatoire »).
> - `POST /ai/support-chat` → `{ message: string, conversation?: [], context?: {} }`.

> 🛡️ **Erreurs Stripe masquées (PHASE 62).** Les échecs Stripe ne renvoient
> **jamais** de détail technique (`No such …`, `pi_`/`cs_`, `requestId`, secrets).
> Le client reçoit un `message` **générique et propre** avec le statut :
> - **400** = problème d'entrée (ex. session/booking invalide) → afficher le
>   `message` et laisser l'utilisateur corriger/réessayer.
> - **503** = Stripe indisponible (réseau/rate limit) → afficher « réessayer plus
>   tard ».
> Les détails techniques (`type`, `code`, `requestId`) restent **côté logs
> serveur uniquement**. **Règle mobile :** afficher le `message` tel quel (déjà
> propre), traiter **503** comme réessayable.

**Structure wallet vérifiée ✅ :**

```json
{
  "currency": "USD",
  "summary": {
    "totalTransactions": 0, "totalGrossUsd": 0, "releasedUsd": 0,
    "pendingUsd": 0, "refundedUsd": 0, "inactiveUsd": 0, "availableUsd": 0
  },
  "transactions": []
}
```

**`GET /payouts` ✅** : scopé par rôle — admin → tout ; `traveler` → les siens ;
autre → `[]`. Un **200 avec tableau vide** est le comportement **normal** pour un
expéditeur, ce n'est pas une erreur.

**Distinction `PAYABLE` / `PROCESSING` / `PAID`** — 🧪 **cycle non testé** (dépend
d'un paiement encaissé) : `PAYABLE` = **libérable**, dû mais **non versé** ·
`PROCESSING` = virement en cours · `PAID` = **réellement versé**, exige une
référence de virement.

✅ **Garde-fous vérifiés (50-4 et 50-5) — la chaîne complète est verrouillée
derrière l'encaissement :**

| Action avant paiement encaissé | Résultat |
|---|---|
| `POST /payouts/bookings/:id/prepare` | **400** « ...que pour un paiement au statut PAID » |
| `PATCH /payments/bookings/:id/refund` | **400** « Cette réservation n'est pas payée » |
| `PATCH /payments/bookings/:id/release` | **400** « ...qu'après livraison confirmée » |
| `PATCH /bookings/:id/confirm-pickup` | **400** « ...tant que le paiement n'est pas validé » |

> ⚠️ **Règle produit majeure pour le mobile :** le **paiement conditionne tout le
> cycle de livraison**. `confirm-pickup` — et donc `in_transit`,
> `confirm-delivery`, `release` — sont **inaccessibles tant que le paiement n'est
> pas validé**. Les écrans « remise du colis » ne doivent s'activer qu'après
> `booking.paymentStatus === 'paid'`.

✅ **Wallet voyageur — cycle réel observé (52-2).** Progression vérifiée sur un
paiement de 25,99 $ (payout 17,85) :

| Moment | `pendingUsd` | `releasedUsd` | `availableUsd` |
|---|---|---|---|
| Avant paiement | 0 | 0 | **0** |
| Après `paid` | **17.85** | 0 | **0** ✅ |
| Après livraison | 17.85 | 0 | **0** ✅ |
| Après `release` | 0 | **17.85** | **17.85** |
| **Après payout `PAID`** | 0 | 17.85 | **0** ✅ *(corrigé en 52-3)* |

✅ **Honnêteté confirmée avant release** : le montant reste en `pendingUsd` et
**jamais** en `availableUsd` tant qu'il n'est pas libéré.

### ✅ BUG-11 corrigé (PHASE 52-3) — `availableUsd` est désormais fiable

```
availableUsd = max(releasedUsd − paidOutUsd − payoutProcessingUsd, 0)
```

**Trois champs ajoutés** au `summary` :

| Champ | Sens |
|---|---|
| `paidOutUsd` | déjà versé au voyageur (payouts `paid`) |
| `payoutProcessingUsd` | virement en cours (payouts `pending`) |
| `payoutPayableUsd` | dû, traitement non engagé (payouts `payable`) |

**Sémantique des statuts** : `PAYABLE` reste disponible · `PENDING` et `PAID`
sont déduits · `FAILED` / `CANCELLED` **ne sont pas** déduits (la somme reste due).

> **Règles mobile :**
> - **`availableUsd`** = **montant net encore à recevoir** → affichable comme tel ✅
> - **`releasedUsd`** = **cumul historique brut** → ⚠️ **ne jamais l'afficher
>   comme un solde** (il ne décroît jamais)
> - Un écran wallet honnête = `pendingUsd` (sous séquestre) · `availableUsd`
>   (à verser) · `payoutProcessingUsd` (en traitement) · `paidOutUsd` (déjà versé)
> - ⚠️ Rappel : un payout `paid` signifie **versement constaté manuellement**
>   (`manual_external`), **pas** un transfert Stripe Connect.
>
> 🧪 Seule la branche `PAID` est vérifiée au runtime ; `PENDING`/`PAYABLE`/`FAILED`
> relèvent du même agrégat mais **n'ont pas été exercées** (aucun payout dans ces
> statuts en base).

> **Wallet sender :** reste à **0 partout** même après un paiement de 25,99 $ —
> le wallet est **exclusivement voyageur**, il ne trace pas les dépenses du
> payeur. ❓ À confirmer : voulu ? L'historique du payeur est dans `GET /payments`.

> **Règle mobile (produit) :** ne **jamais** afficher « payé » pour un payout
> `PAYABLE`. Libellés honnêtes : « à libérer » / « en traitement » / « versé ».
> Ne pas présenter `inactiveUsd` comme un solde disponible.

**Paiement mobile** ❓ **toujours non résolu — mais le flux est maintenant connu.**

✅ **Vérifié en 50-4 :** `POST /payments/bookings/:id/initiate` sur une
réservation `accepted` crée le paiement **et** une session Stripe Checkout de
test. La réponse expose, dans `payment.metadata` :

```json
{
  "mode": "stripe_test", "stripeReady": true,
  "stripeCheckoutSessionId": "cs_test_…",
  "stripeCheckoutUrl": "https://checkout.stripe.com/c/pay/cs_test_…",
  "checkoutCreatedAt": "2026-07-16T11:00:23.401Z"
}
```

Le paiement est alors en `status: "requires_action"` et la réservation en
`paymentStatus: "pending"`.

### Flux de paiement complet ✅ **documenté** (PHASE 50-5)

```
POST /payments/bookings/:id/initiate        (réservation "accepted" obligatoire)
   -> 201 · payment.status = requires_action · booking.paymentStatus = pending
   -> metadata.stripeCheckoutUrl = https://checkout.stripe.com/c/pay/cs_test_…
   -> [PAGE HÉBERGÉE STRIPE — saisie de la carte]
   -> redirection success_url : /bookings?payment=success&session_id=cs_test_…
   -> POST /payments/confirm-checkout-session { sessionId }
   -> payment.status = paid   [🧪 étape non vérifiée]
```

**`success_url` / `cancel_url` actuels** (vérifiés) :
`http://localhost:3000/bookings?payment=success&session_id={CHECKOUT_SESSION_ID}`
et `…?payment=cancelled` — **codés en dur vers le web** (`STRIPE_WEB_APP_URL`).

**`POST /payments/confirm-checkout-session`** ✅ vérifié : interroge Stripe et
**ne marque payé que si Stripe répond `paid`**. Sinon → `201` avec
`{ paid: false, stripePaymentStatus: "unpaid", message: "Le paiement Stripe n'est
pas encore confirmé." }`. **Aucun faux `PAID` possible.** Non-payeur → **403**.

> **Décision (PHASE 56) — Option A recommandée pour le MVP, backend PRÊT :**
> - `POST /payments/bookings/:id/initiate` accepte désormais
>   **`{ "platform": "mobile" }`** → Stripe renvoie des **deep links** :
>   `success_url = coligo://payment/success?session_id={CHECKOUT_SESSION_ID}` et
>   `cancel_url = coligo://payment/cancel`. ✅ **Stripe accepte le schéma custom**
>   (vérifié). Le schéma est configurable (`MOBILE_APP_SCHEME`).
> - Flux mobile : ouvrir `stripeCheckoutUrl` (WebView/navigateur) → payer →
>   l'OS ouvre `coligo://payment/success` → l'app relit `booking.paymentStatus`.
> - **Le webhook Stripe est la source de vérité** : même si l'app est fermée après
>   paiement, `booking.paymentStatus` passe `paid` côté serveur.
>   `confirm-checkout-session` reste un **fallback**.
> - **Option B** (PaymentSheet natif) : ❌ aucun endpoint PaymentIntent, backend à
>   écrire + dépendance → itération 2.
>
> **À faire côté Flutter :** enregistrer le schéma `coligo://` (Android
> intent-filter / iOS `CFBundleURLTypes`), intercepter le retour, gérer « app
> tuée » via `booking.paymentStatus`. Pour le web, `platform` est optionnel
> (défaut `web`).
>
> ⚠️ **Webhook implémenté mais non validé runtime** (Stripe CLI absente) — à
> tester avant production (`stripe listen`). Voir
> [`../qa/phase-56-stripe-webhook-mobile-payment.md`](../qa/phase-56-stripe-webhook-mobile-payment.md).

---

## I. KYC

> ✅ **Section entièrement vérifiée au runtime en PHASE 50-3** (upload → soumission
> → lecture → review admin → `isKycVerified: true`).

| Méthode | Chemin | Statut |
|---|---|---|
| POST | `/kyc/uploads` | ✅ **201** (multipart) |
| POST | `/kyc/submit` | ✅ **201** |
| GET | `/kyc/me` | ✅ 200 |
| GET | `/kyc/files/:fileId` | ✅ 200 propriétaire / **403** tiers / 200 admin |
| GET | `/kyc/:id` | 🧪 |
| PATCH | `/kyc/:id/review` | ✅ 200 (admin) — **hors mobile** |

**`POST /kyc/uploads`** — `multipart/form-data` :
- champ fichier : **`file`** · champ `kind` : `document_front` \| `document_back`
  \| `selfie_with_document`.
- **Taille max : 8 Mo** (`KYC_MAX_FILE_BYTES = 8 * 1024 * 1024`).
- **Types acceptés** : documents → `image/jpeg`, `image/png`, `application/pdf` ;
  **selfie → `image/jpeg`, `image/png` uniquement (pas de PDF)**.
- Validation par **magic bytes** ✅ **vérifié** : un fichier texte renommé `.png`
  est **refusé (400)** « Format de fichier non reconnu. Formats acceptés : JPG,
  PNG ou PDF. » Un `mimetype` déclaré incohérent avec la signature réelle est refusé.
- ✅ **Vérifié** : un **PDF en `selfie_with_document` est refusé (400)**
  (« La photo de vérification doit être une image JPG ou PNG. ») alors qu'il est
  **accepté en `document_front` (201)**. Le sélecteur de fichier mobile doit donc
  **filtrer différemment selon le `kind`**.
- `kind` invalide → **400** ✅.
- Limite : **20 uploads / 60 s** → gérer le **429**.
- Réponse ✅ **vérifiée** — **`fileId` opaque**, aucun `storagePath` :
  ```json
  {"fileId":"3012a27f-…","kind":"document_front","mimeType":"image/png","sizeBytes":70}
  ```

**`POST /kyc/submit`** :

```json
{
  "documentType": "passport",                    // passport|national_id|driver_license|residence_permit
  "documentFrontFileId": "<UUID>",               // requis
  "selfieWithDocumentFileId": "<UUID>",          // requis
  "documentBackFileId": "<UUID>",                // optionnel
  "documentNumber": "X1234567",                  // optionnel, max 64
  "documentCountry": "Canada",                   // optionnel, max 80
  "documentExpirationDate": "2030-01-31"         // optionnel, ISO date
}
```

**Réponse `POST /kyc/submit`** ✅ — `201`, `status: "pending"`.
⚠️ **BUG-09** : la réponse contient aussi `documentFrontUrl: null`,
`documentBackUrl: null`, `selfieUrl: null` — **champs hérités inutilisés**. Le
mobile doit s'appuyer **uniquement** sur les `*FileId`.

**`GET /kyc/me`** ✅ — ⚠️ renvoie **200 avec un corps vide** quand aucun dossier
n'existe (ni `{}` ni `null` explicite). **Le parseur Flutter doit gérer un corps
vide sans planter.** Après soumission : `status: "pending"` ✅.

**Statuts (`KycStatus`)** : `pending` · `under_review` · `approved` · `rejected`.

**`GET /kyc/files/:fileId`** ✅ **vérifié** : flux binaire (`Content-Type` réel,
`Cache-Control: no-store, private`). **Propriétaire → 200** · **tiers → 403**
(« Accès refusé à ce fichier. ») · **admin → 200**.

**Cycle complet vérifié :** soumission → notification « Vérification d'identité
soumise » → review admin `approved` → **`isKycVerified: true`** sur le profil →
notification « KYC approuvé » → email **`skipped`** (mode console, aucun envoi).

> **Note produit :** l'approbation KYC est **manuelle (admin)**. Le mobile doit
> gérer l'attente : l'utilisateur reste en `pending` jusqu'à décision humaine, et
> **ne peut pas publier de trajet** entre-temps.

---

## J. Messagerie

> ✅ **Section vérifiée de bout en bout en PHASE 50-4** sur une vraie réservation
> (débloquée par la correction de BUG-06).

| Méthode | Chemin | Statut |
|---|---|---|
| GET | `/messaging/conversations` | ✅ 200 |
| GET | `/messaging/unread-count` | ✅ 200 |
| GET | `/messaging/bookings/:bookingId/messages` | ✅ 200 participant · **403** tiers |
| POST | `/messaging/bookings/:bookingId/messages` | ✅ **201** participant · **403** tiers |
| PATCH | `/messaging/messages/:id/read` | 🧪 |
| PATCH | `/messaging/messages/:id/report` | ✅ **200** · **400** sur son propre message |
| GET | `/messaging/reports` · PATCH `/messages/:id/resolve-report` | ✅ 200 admin, **hors mobile** |

**Cloisonnement ✅ vérifié :** un non-participant reçoit **403** (« Vous ne pouvez
pas accéder à cette conversation. ») **en lecture comme en écriture**.

**Structure d'un message ✅ confirmée** — clés réellement renvoyées :

```
id · bookingId · senderId · recipientId · content · status · moderationStatus
· isReported · isRead · readAt · createdAt · updatedAt · sender · recipient
```

> **Confidentialité vérifiée :**
> - **Aucun** `aiReason` / `aiRiskLevel` / `aiAnalysis` — l'analyse IA interne
>   n'est **jamais** exposée à l'utilisateur ✅
> - `sender` / `recipient` sont projetés en **`firstName` / `lastName`
>   uniquement** — ni email ni téléphone ✅
> - Signaler **son propre** message → **400** ✅
>
> La réponse de `GET /bookings/:id/messages` est un **objet** `{ booking, messages }`
> (et non un tableau nu) — attention au parseur Flutter.

**Envoi** : `{ "content": "…" }` — min 1, max 2000 caractères ; `clientReference`
optionnel (max 120) ❓ *utile pour l'idempotence côté mobile — usage exact à confirmer*.

**Règles vérifiées dans le code** (🧪 non testées) : conversation **liée à une
réservation**, participants uniquement (tiers → 403) ; les champs d'analyse IA
(`aiReason`, `aiRiskLevel`, `aiAnalysis`) **ne sont jamais** renvoyés à
l'utilisateur ; le correspondant est projeté **sans email ni téléphone** ;
signaler son propre message est refusé.

> **Pas de WebSocket / temps réel** ❌ — le mobile devra faire du polling
> (`/messaging/unread-count`) en attendant une solution push (§O).

---

## K. Support

> ✅ **Section vérifiée de bout en bout en PHASE 50-3** (création → réponse admin →
> note interne → statut → notification).

| Méthode | Chemin | Statut |
|---|---|---|
| POST | `/support-tickets` | ✅ **201**, `status: "open"` |
| GET | `/support-tickets/me` | ✅ 200 |
| GET | `/support-tickets/:id` | ✅ 200 propriétaire / **403** tiers |
| POST | `/support-tickets/:id/messages` | 🧪 (réponse **utilisateur**) |
| GET | `/support-tickets` | ❓ admin ou utilisateur — à confirmer |
| `/support-tickets/admin/**` | ✅ 200 admin · **403** non-admin | hors mobile |

**Création** : `{ "category": <enum>, "subject": "…", "description": "…", "priority": <enum optionnel> }`

**`category`** (requis) : `booking` · `payment` · `dispute` · `parcel` · `trip` ·
`account` · `technical` · `other`
**`priority`** (optionnel) : `low` · `normal` · `high` · `urgent`
**`status`** : `open` · `in_progress` · `resolved` · `closed`

> ⚠️ **Correction documentaire (DOC-01).** `critical-paths.md` annonce
> « sujet ≥ 5, description ≥ 20 » : **c'est faux**. Le DTO n'impose **aucun
> `MinLength`** — seulement `@IsNotEmpty()`, `subject` max 180, `description`
> max 4000. **Vérifié** : `description: "trop court"` (10 car.) → **201**.
> Le mobile doit donc **valider côté client** s'il veut un minimum réel.

> **Règle mobile — ✅ vérifiée en 50-3 :** les **notes internes admin** ne sont
> **jamais** exposées à l'utilisateur. Testé avec une note interne explicite
> (`isInternalNote: true`) : absente de la vue utilisateur, visible côté admin.
> ⚠️ Le champ est **`isInternalNote`** (et non `isInternal`) — champ **admin
> uniquement**, hors périmètre mobile.

**Notification vérifiée** : une réponse admin publique génère « Réponse du support
ColiGo » côté utilisateur ✅.

Un assistant IA existe (`POST /ai/support-chat`) ❓ — pertinence mobile à trancher.

---

## L. Litiges

> ✅ **Section entièrement vérifiée (50-4 + 52-4)** — décisions financières
> **incluses**, avec de vrais remboursements Stripe test.
>
> ⚠️ **Contrainte de séquence majeure (52-4) :** une réservation **`disputed`
> bloque `confirm-pickup`**. Le chemin litige → `release_traveler_payment` exige
> donc que la **livraison soit confirmée AVANT** l'ouverture du litige. Un litige
> ouvert trop tôt **fige la réservation** jusqu'à résolution.
> **L'app doit avertir l'utilisateur** : ouvrir un litige suspend la livraison.

| Méthode | Chemin | Statut |
|---|---|---|
| POST | `/disputes` | ✅ **201** participant · **403** tiers · **400** preuve invalide |
| GET | `/disputes/me` | ✅ 200 |
| GET | `/disputes/:id` | ✅ 200 participant |
| GET | `/disputes` | ✅ 200 admin |
| PATCH | `/disputes/:id/review` | ✅ 200 admin · **403** non-admin — **hors mobile** |
| PATCH | `/disputes/:id/resolve` | ✅ **403** non-admin · 🧪 décisions — **hors mobile** |

**Effet vérifié :** ouvrir un litige bascule la réservation en **`disputed`** ✅.

> ⚠️ `PATCH /disputes/:id/review` **ne prend aucun corps** : il bascule seulement
> le litige en `under_review`. La note admin s'ajoute via `resolve` (`adminNote`).
>
> **Garde-fou produit vérifié ✅ :** `resolve` avec
> `resolution: "release_traveler_payment"` **sans livraison confirmée** → **400**
> (« Le paiement voyageur ne peut être libéré que si la livraison a été
> confirmée »). Aucune fausse livraison, aucun faux payout possible.
>
> `resolution` (enum) : `none` · `refund_sender` · `release_traveler_payment` ·
> `partial_refund` · `close_no_action`.

**Création** :

```json
{
  "bookingId": "<UUID>",
  "reason": "<enum DisputeReason>",
  "message": "…",                 // min 10, max 2000
  "evidenceUrls": ["https://…"]   // optionnel, max 5, http/https uniquement
}
```

**Preuves** ⚠️ : `evidenceUrls` n'accepte que des **URL http/https** (`javascript:`,
`data:`, `file:` refusés ; max 5 ; 500 caractères). **Il n'existe aucun upload de
preuve** — le code le qualifie explicitement de « provisoire ». **Un mobile ne
peut donc pas joindre une photo de preuve** sans hébergement externe ❌ (§O).

Les décisions admin (`refund_sender`, `partial_refund`,
`release_traveler_payment`) **ne concernent pas l'app utilisateur**.

---

## M. Notifications

> ✅ **Section vérifiée en PHASE 50-3** avec de vraies notifications (KYC, support).

| Méthode | Chemin | Statut |
|---|---|---|
| GET | `/notifications/me` | ✅ **200 avec données réelles** |
| GET | `/notifications/me/unread-count` | ✅ 200 — `{"unread": 2}` → `{"unread": 0}` |
| PATCH | `/notifications/me/read-all` | ✅ **200** |
| PATCH | `/notifications/:id/read` | ✅ **200** · **403** sur celle d'autrui |
| PATCH | `/notifications/:id/archive` | 🧪 |
| GET | `/notifications` · `/notifications/:id` | admin ❓ |
| POST | `/notifications` | ✅ **débloqué en 52-1** (était 400) — **admin-only** (403 sinon), **hors mobile** |

**Payload réel ✅ confirmé :**

```json
{
  "id": "0fbba864-…",
  "userId": "47d7ff63-…",
  "title": "Vérification d’identité soumise",
  "message": "Votre vérification d’identité a été soumise. Elle sera examinée…",
  "type": "kyc",
  "channel": "in_app",
  "status": "…"
}
```

**Types observés en runtime :** `kyc` (soumission, approbation), support
(« Réponse du support ColiGo »). ⚠️ `title` et `message` sont **rédigés en
français côté serveur** — le mobile ne peut pas les localiser ; il faudrait
s'appuyer sur `type`. **Liste exhaustive des types : à confirmer.**

**Push** ❌ : **aucune infrastructure push** (pas de FCM/APNs, aucun endpoint
d'enregistrement de device token). Les notifications sont **in-app uniquement**,
donc en **polling**.

**Emails** : `EMAIL_PROVIDER=console` ⇒ statut `SKIPPED`, **aucun envoi réel**.
`GET /emails/admin/**` est **admin uniquement** — hors mobile.

---

## N. Erreurs standard

| Code | Signification | Traitement mobile |
|---|---|---|
| **400** | Validation ou règle métier | Afficher le message. ⚠️ Couvre **aussi** l'ownership sur colis/trajets (BUG-03) |
| **401** | Non connecté / token expiré | Purger le token → écran de connexion |
| **403** | Interdit (rôle/propriété) | Message « accès refusé », **pas** de déconnexion |
| **404** | Introuvable | Écran vide dédié |
| **409** | Conflit (ex. email déjà utilisé) | Message ciblé sur le champ |
| **429** | Rate limit (5/min sur auth, 20/min sur upload KYC) | Backoff + message d'attente |
| **500** | Erreur serveur | Message générique + retry |

**Format d'erreur NestJS** (vérifié ✅) :

```json
{ "message": "…" | ["…", "…"], "error": "Bad Request", "statusCode": 400 }
```

> `message` est **soit une chaîne, soit un tableau de chaînes** (erreurs de
> validation). Le parseur Flutter **doit gérer les deux** — sinon crash sur la
> première erreur de formulaire.

---

## O. Points à confirmer avant Flutter

### Bloquants

1. ~~**Inscription (BUG-01)**~~ — ✅ **résolu en PHASE 50-2** : payload figé,
   `role` optionnel `sender`/`traveler`.
2. ~~**Rôle voyageur (BUG-02)**~~ — ✅ **résolu en PHASE 50-2** : rôle choisi à
   l'inscription. **Mais** le parcours voyageur exige un **KYC approuvé** avant
   publication de trajet (règle métier, non un bug) — à intégrer aux écrans.
3. **Refresh token** ❌ — JWT 7 j, aucun renouvellement. Décider : (a) implémenter
   un refresh, (b) assumer une reconnexion tous les 7 jours. Impacte directement
   l'architecture d'auth Flutter. **Toujours ouvert.**
4. **Paiement mobile** ❓ — **flux entièrement documenté en 50-5**, mais **décision
   non prise** : (A) WebView sur `stripeCheckoutUrl` — *backend déjà prêt, exige
   des deep links* — ou (B) PaymentIntent/PaymentSheet natif — *backend à écrire
   + dépendance*. **Recommandation : A pour le MVP.** Voir
   [`phase-50-5-payment.md`](../qa/phase-50-5-payment.md) §9.1.

### Importants

5. **Ownership 400 vs 403 (BUG-03)** — ✅ corrigé sur `PATCH`/`DELETE` colis ;
   ⚠️ **toujours incohérent** sur la création de colis pour autrui et sur les
   trajets. Figer la sémantique **avant** d'écrire l'intercepteur d'erreurs Flutter.
6. **Calcul des prix côté client sur `POST /trips`** — contraire au principe
   « montants recalculés backend » ; à simplifier.
7. **Upload de preuves de litige** ❌ — URLs http/https uniquement, aucun upload.
8. **Pagination** ❌ — absente sur `/parcels`, `/trips`, `/notifications/me`,
   `/messaging/conversations`. Risque de performance en mobile.
9. **Payload des notifications** ❓ — types et structure à documenter.
10. **Base URL staging** ❌ — à créer ; prévoir une config par environnement
    (`--dart-define`).

### Confirmés / sans action

11. **Upload KYC mobile** ✅ compatible : `multipart/form-data`, champ `file`,
    8 Mo, JPEG/PNG/PDF (selfie : JPEG/PNG). `Dio`/`http` gèrent nativement.
12. **Stockage token sécurisé** — `flutter_secure_storage` (Keychain / Keystore).
    **Jamais** en `SharedPreferences`.
13. **Deep links** ❌ — aucun schéma défini, et **désormais bloquants** :
    `success_url` / `cancel_url` pointent **en dur** vers `http://localhost:3000`
    (vérifié). Il faut un schéma applicatif (`coligo://payment/success`) **et**
    rendre ces URLs configurables côté backend (`STRIPE_WEB_APP_URL`).
    **Prérequis de l'option A du point 4.**
14. **Rôle admin non nécessaire dans l'app utilisateur** ✅ — toutes les routes
    `/admin/**`, `/audit-logs`, `/payouts/:id/*`, `/kyc/:id/review`,
    `/disputes/:id/resolve` sont **hors périmètre mobile** (403 vérifié pour un
    compte non-admin).

---

## API gaps pour mobile (endpoints manquants)

| # | Manque | Impact | Priorité |
|---|---|---|---|
| 1 | `POST /auth/refresh` | Déconnexion sèche à 7 jours | **Haute** |
| 2 | `POST /auth/logout` | Aucune invalidation serveur | Moyenne |
| 3 | ~~Choix du rôle voyageur~~ → ✅ **livré en PHASE 50-2** (à l'inscription). *Reste absent : la **bascule de rôle après inscription** — un `sender` ne peut pas devenir `traveler` sans créer un autre compte.* | Choix irréversible pour l'utilisateur | Moyenne |
| 4 | Paiement natif (PaymentIntent / PaymentSheet) | Pas de paiement in-app propre | **Haute** |
| 5 | Enregistrement device token (FCM/APNs) | Aucune notification push | **Haute** |
| 6 | Upload de preuves de litige | Preuve photo impossible en mobile | Moyenne |
| 7 | Pagination des listes | Performance / scroll infini | Moyenne |
| 8 | Réinitialisation de mot de passe | **Aucune route « mot de passe oublié »** | **Haute** |
| 9 | Vérification d'email | `isEmailVerified` existe mais **aucun endpoint** ne le déclenche | Moyenne |
| 10 | Suppression de compte | Exigence RGPD / stores (Apple & Google l'imposent) | **Haute** |
| 11 | ~~`POST /bookings` cassé (500)~~ — BUG-06 | ✅ **corrigé en 50-4** | — |
| 12 | 4 contrôleurs `/wallets`, `/analytics`, `/insurance`, `/safescan` → **404** — BUG-07 | ✅ **tranché en 50-4 : hors MVP, non routés** (stubs sans guard). **Ne pas les utiliser** ; le wallet réel est `/payments/me/wallet` | — |
| 15 | Complétion du paiement / passage à `PAID` | **Écran de paiement non finalisable** — à lever manuellement dans un navigateur | **Haute** |
| 16 | **Webhook Stripe non testé** (Stripe CLI absente) | Si l'app est fermée pendant le paiement, **rien ne confirme** — indispensable en production | **Haute** |
| 17 | ~~`PATCH /payments/:id/mark-paid` cassé (400) — **BUG-10**~~ | ✅ **corrigé en 52-1** (ainsi que `mark-payout-paid` et `POST /notifications`) | — |
| 18 | 5 endpoints à corps **non validé** (`type` TS au lieu d'une classe) : `/ai/*`, `confirm-pickup`/`confirm-delivery`, `create-checkout-session`, `confirm-checkout-session` | Entrée non bornée ; incohérent avec le reste de l'API. Aucune faille connue (validation manuelle en service) | Moyenne |
| 13 | Bascule de rôle `sender ⇄ traveler` après inscription | Choix irréversible sans nouveau compte | Moyenne |
| 14 | Textes serveur non localisés (`matchReasons`, `title`/`message` des notifications) | App multilingue impossible sans retraduction | Moyenne |

> Les points **8, 9 et 10** ont été identifiés en auditant les contrôleurs
> réels : aucune route correspondante n'existe. **Apple et Google exigent la
> suppression de compte in-app** pour toute app proposant la création de compte —
> c'est un **risque de rejet en store**, à traiter avant publication.

---

## État de vérification par domaine (après PHASE 50-4)

| Domaine | État | Prêt à coder en Flutter ? |
|---|---|---|
| Auth (register/login, 3 rôles) | ✅ vérifié runtime | **Oui** |
| Profil / `users/me` | ✅ vérifié runtime | **Oui** |
| KYC (upload → submit → review) | ✅ vérifié runtime | **Oui** |
| Colis | ✅ vérifié runtime | **Oui** |
| Trajets | ✅ vérifié runtime | **Oui** |
| Matching | ✅ vérifié runtime | **Oui** |
| **Réservations** | ✅ **vérifié runtime (50-4)** | **Oui** |
| **Messagerie** | ✅ **vérifié runtime (50-4)** | **Oui** |
| **Litiges** (ouverture) | ✅ **vérifié runtime (50-4)** | **Oui** |
| Support | ✅ vérifié runtime | **Oui** |
| Notifications | ✅ vérifié runtime | **Oui** |
| Codes d'erreur 400/403/404 | ✅ harmonisés et vérifiés | **Oui** |
| **Paiement — initiation + Checkout** | ✅ vérifié (session Stripe test réelle) | Oui |
| **Paiement — complétion / `PAID`** | ✅ **vérifié runtime (52-2)** — vrai paiement Stripe test | **Oui** |
| **Garde-fous financiers** | ✅ **tous vérifiés** (avant ET après encaissement) | — |
| **Cycle de livraison** (pickup → delivered) | ✅ **vérifié runtime (52-2)** | **Oui** |
| **Release** | ✅ **vérifié runtime (52-2)** — admin uniquement | **Oui** |
| **Payout `PAYABLE → PROCESSING → PAID`** | ✅ **vérifié runtime (52-2)** — mais `manual_external` | Oui (lecture) |
| **Wallet voyageur** | ✅ **vérifié + BUG-11 corrigé (52-3)** | **Oui** |
| **Refund complet / partial refund** | ✅ **vérifiés runtime (52-4)** — refunds Stripe réels | **Oui** |
| **Litiges financiers** (`refund_sender`, `partial_refund`, `release_traveler_payment`) | ✅ **vérifiés runtime (52-4)** | **Oui** |
| **Webhook Stripe** | ⛔ **non testé** (CLI absente) | **Non** |
| Endpoints morts (`/wallets`…) | ❌ **n'existent pas** — ne pas utiliser | — |

## Prochaine étape

**PHASE 50-4 est faite.** BUG-06 est corrigé (verrou de capacité conservé, prouvé
par test de concurrence) et BUG-08 harmonise 400/403. La marketplace est
désormais exercée **de l'inscription au litige**.

**Le dernier maillon non validé : la complétion du paiement.**

1. **Compléter un paiement Stripe test dans un navigateur** (carte
   `4242 4242 4242 4242`) pour débloquer `PAID`, le cycle payout
   `PAYABLE → PROCESSING → PAID`, les remboursements et
   `release_traveler_payment` après livraison confirmée.
2. **Trancher le paiement mobile** (§O.4) : WebView sur `stripeCheckoutUrl` +
   deep link de retour, ou nouvel endpoint natif. **Décision structurante.**
3. **Trancher le refresh token** (§O.3) : JWT 7 jours sans renouvellement.

> Les statuts 🧪 et ❓ doivent passer à ✅ avant de coder l'écran correspondant.
> Un contrat honnête vaut mieux qu'un contrat complet : ne codez pas contre un 🧪.

### Mise à jour PHASE 52 + 53 — le cycle financier est intégralement validé

Depuis la rédaction ci-dessus, **tout le cycle financier a été vérifié au runtime**
avec de vrais paiements Stripe test : paiement → `PAID` → livraison → release →
payout `PAYABLE → PROCESSING → PAID`, **refund complet, partial refund et litiges
financiers** (`refund_sender`, `partial_refund`, `release_traveler_payment`).
Wallet fiable (BUG-11 corrigé, formule vérifiée). Détails : `manual-qa-run.md`
§16-18, `phase-52-4-refunds-disputes.md`.

**Décisions à trancher avant de coder les écrans mobiles concernés** (PHASE 53,
détail dans [`../qa/phase-53-preproduction-cleanup.md`](../qa/phase-53-preproduction-cleanup.md) §3) :

| Écran / thème | Décision bloquante |
|---|---|
| **Paiement** | D-C (WebView Checkout vs natif) + `success_url` en dur `localhost` → **deep links** |
| **Auth / session** | D-E (refresh token vs reconnexion 7 j) |
| **Compte** | D-F (suppression de compte — **obligation store**) |
| **Wallet / payout** | D-B (payout `manual_external` vs Stripe Connect) ; `availableUsd` fiable, `releasedUsd` = historique |
| **Litige** | ⚠️ un litige ouvert **avant livraison fige la réservation** (52-4 §7) |
| **Tous les libellés** | **PHASE 54 faite côté web** — localiser à partir des **codes**, jamais des phrases serveur. Référence FR/EN : `apps/web/src/lib/business-labels.ts` à porter en Flutter |

### i18n — règles pour le mobile (PHASE 54)

Le web centralise désormais tous les libellés métier dans
**`apps/web/src/lib/business-labels.ts`** (catégories, statuts, décisions,
priorités, types, rôles — FR/EN). **Le mobile doit répliquer cette table**, pas
réinventer des dictionnaires par écran.

- **Afficher à partir des CODES** (`status`, `category`, `reason`, `type`) — jamais
  la valeur brute (`paid`, `clothing`) ni une phrase serveur.
- **`matchReasons`** est renvoyé **en français** par le backend : **ne pas
  l'afficher**. Reconstruire les raisons à partir de l'objet **`reasons`**
  (drapeaux booléens : `sameDepartureCountry`, `enoughWeight`…).
- ⚠️ **Notifications** : `title`/`message` arrivent **en français du serveur**
  (le `type` est un code traduisible, le corps non). Limite backend connue —
  gérer côté app ou attendre une phase backend « codes structurés ».
- Catégorie colis : `value` API = code canonique (`clothing`), libellé localisé
  à l'affichage. Le backend accepte du texte libre → prévoir le fallback lisible.

> **Flutter peut démarrer sur tout le parcours** — auth, KYC, colis, trajets,
> matching, réservation, paiement (Checkout), wallet, messagerie, support,
> notifications, litiges — **tous vérifiés**. Mais l'**écran de paiement** attend
> D-C + deep links, et **tout libellé** attend la PHASE 54.
