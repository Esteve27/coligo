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

## 🔴 STOP — À lire avant tout développement Flutter

**Mise à jour PHASE 50-3 (2026-07-16) — QA marketplace runtime exécutée.**

> ### `POST /bookings` renvoie **500**. Aucune réservation n'est créable.
>
> **BUG-06** — cause racine identifiée et prouvée (`FOR UPDATE` sur le côté
> nullable d'un `LEFT JOIN`, refusé par PostgreSQL —
> `bookings.service.ts:135-140`). Reproduit **3/3**, confirmé par les logs
> PostgreSQL. Détail : [`phase-50-3-bugs.md`](../qa/phase-50-3-bugs.md).
>
> **Conséquence directe pour le mobile :** les écrans **réservation, paiement,
> wallet voyageur, payout, messagerie et litige** reposent sur un chemin qui
> **n'a jamais fonctionné en runtime**. Leurs contrats (sections G à L) sont des
> **lectures de code**, pas des faits vérifiés. **Ne codez pas ces écrans avant
> la PHASE 50-4.**
>
> **Ce qui est solide et prêt à coder :** auth, profil, KYC, colis, trajets,
> matching, support, notifications — **tous vérifiés au runtime** ci-dessous.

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
- ⚠️ **Piège partiellement corrigé (BUG-03, PHASE 50-2)** — état réel vérifié :

  | Cas | Code | Statut |
  |---|---|---|
  | `PATCH` / `DELETE` colis d'autrui | **403** | ✅ corrigé |
  | `POST /parcels` pour le compte d'autrui | **400** | ⚠️ reste 400 |
  | Refus de propriété sur **trajets** | **400** | ⚠️ reste 400 |

  Les deux cas restants viennent de `account-access.service.ts` et
  `trips.service.ts`, **hors périmètre de PHASE 50-2**.
  **Règle mobile :** ne **pas** supposer que 400 = « erreur de formulaire ».
  Certains 400 sont encore des refus d'autorisation. Afficher le `message` de
  l'API plutôt qu'un texte générique déduit du code HTTP.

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

### Refresh / logout ❌ **manquants**

- **Aucun `POST /auth/refresh`.** `JWT_REFRESH_SECRET` existe dans `.env` mais
  **aucun refresh token n'est émis ni accepté** (`auth.service.signToken` ne
  produit qu'un access token).
- **Aucun `POST /auth/logout`** → déconnexion = suppression locale du token.
- **Durée de vie du JWT : 7 jours** (`expiresIn: '7d'`). Passé ce délai,
  l'utilisateur est déconnecté **sans possibilité de renouvellement silencieux**.
  → Décision produit requise en PHASE 50-2 (voir §O).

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

> ## 🔴 `POST /bookings` est CASSÉ — **500** (BUG-06)
> Vérifié 3/3 en PHASE 50-3. **Aucune réservation n'est créable aujourd'hui.**
> Cause : `FOR UPDATE` + `LEFT JOIN` refusé par PostgreSQL
> (`bookings.service.ts:135-140`). **Toute cette section est donc théorique**, de
> même que les sections H (paiements), J (messagerie) et L (litiges) qui en
> dépendent. Correction prévue en **PHASE 50-4**.

| Méthode | Chemin | Statut |
|---|---|---|
| POST | `/bookings` | 🔴 **500 — CASSÉ (BUG-06)** |
| GET | `/bookings` | ✅ 200 (`[]`) |
| GET | `/bookings/:id` | ✅ **403** pour un non-participant (vérifié) |
| PATCH | `/bookings/:id` | 🧪 |
| PATCH | `/bookings/:id/cancel` | 🧪 |
| PATCH | `/bookings/:id/cancel-with-refund` | 🧪 |
| PATCH | `/bookings/:id/confirm-pickup` | 🧪 |
| PATCH | `/bookings/:id/confirm-delivery` | 🧪 |
| PATCH | `/bookings/:id/release-payment` | 🧪 |

**Création** (❌ actuellement 500) : `{ "parcelId": "…", "tripId": "…" }` — tous
les champs du DTO sont optionnels ❓ (`matchId`, `senderId`, `travelerId` aussi
acceptés). Testé avec `{parcelId, tripId}` **et** avec `senderId`/`travelerId`
explicites : **500 dans les deux cas**.

**Statuts (`BookingStatus`)** : `pending` · `accepted` · `picked_up` ·
`in_transit` · `delivered` · `cancelled` · `disputed`.
**Statuts paiement (`BookingPaymentStatus`)** : `unpaid` · `pending` · `paid` ·
`released` · `refunded` · `failed`.

> **Règle mobile :** les montants sont **recalculés côté backend**. Ne jamais
> envoyer de prix depuis Flutter.

---

## H. Paiements / wallet / payouts

> 🔴 **Dépend de BUG-06.** Aucun paiement n'a pu être initié : il faut une
> réservation. **Aucun appel Stripe n'a été émis** de toute la QA.

| Méthode | Chemin | Statut |
|---|---|---|
| GET | `/payments/me/wallet` | ✅ 200 |
| GET | `/payments` | ✅ 200 (`[]`, scopé) |
| GET | `/payments/:id` | 🧪 |
| POST | `/payments/bookings/:bookingId/initiate` | ⚠️ **400** pour un non-expéditeur (**devrait être 403** — BUG-08) · 🧪 cas nominal |
| POST | `/payments/create-checkout-session` | 🧪 |
| POST | `/payments/confirm-checkout-session` | 🧪 |
| PATCH | `/payments/bookings/:bookingId/refund` \| `/release` | 🧪 admin |
| POST | `/payments/webhook` | Stripe → serveur, **jamais appelé par le mobile** |
| GET | `/payouts` · `/payouts/:id` | ✅ 200 (scopé par rôle) |
| PATCH | `/payouts/:id/processing` \| `/mark-paid` \| `/failed` | admin, **hors mobile** |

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

**Distinction `PAYABLE` / `PROCESSING` / `PAID`** — 🧪 non testée en runtime :
`PAYABLE` = **libérable**, dû mais **non versé** · `PROCESSING` = virement en
cours · `PAID` = **réellement versé**, exige une référence de virement.

> **Règle mobile (produit) :** ne **jamais** afficher « payé » pour un payout
> `PAYABLE`. Libellés honnêtes : « à libérer » / « en traitement » / « versé ».

**Paiement mobile** ❓ **non résolu** : le flux actuel est **Stripe Checkout web**
(`create-checkout-session`). Il n'existe **aucun** endpoint de type
PaymentIntent/PaymentSheet natif. Une app Flutter devrait ouvrir la session
Checkout dans un navigateur/WebView et gérer le retour. **À trancher en 50-2** (§O).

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

> 🔴 **Dépend de BUG-06.** La conversation est liée à une réservation : aucune
> réservation créable ⇒ **aucun échange réel testé**. Seuls les **refus d'accès**
> ont pu être vérifiés (sur une réservation préexistante en base).

| Méthode | Chemin | Statut |
|---|---|---|
| GET | `/messaging/conversations` | ✅ 200 (`[]`) |
| GET | `/messaging/unread-count` | ✅ 200 |
| GET | `/messaging/bookings/:bookingId/messages` | ✅ **403** non-participant · 🧪 participant |
| POST | `/messaging/bookings/:bookingId/messages` | ✅ **403** non-participant · 🧪 participant |
| PATCH | `/messaging/messages/:id/read` | 🧪 |
| PATCH | `/messaging/messages/:id/report` | 🧪 |
| GET | `/messaging/reports` · PATCH `/messages/:id/resolve-report` | ✅ 200 admin, **hors mobile** |

**Cloisonnement ✅ vérifié :** un non-participant reçoit **403** (« Vous ne pouvez
pas accéder à cette conversation. ») **en lecture comme en écriture**.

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

> 🔴 **Dépend de BUG-06.** Un litige exige un `bookingId` : aucune ouverture
> réelle testée. Seul le **refus d'accès** a été vérifié.

| Méthode | Chemin | Statut |
|---|---|---|
| POST | `/disputes` | ✅ **403** sur réservation d'autrui · 🧪 cas nominal |
| GET | `/disputes/me` | ✅ 200 (`[]`) |
| GET | `/disputes/:id` | 🧪 |
| GET | `/disputes` | ✅ 200 admin |
| PATCH | `/disputes/:id/review` · `/resolve` | **admin — hors app utilisateur** |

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
| GET | `/notifications` · `/notifications/:id` · POST | admin / interne ❓ |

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
4. **Paiement mobile** ❓ — Stripe Checkout web (WebView + retour) ou nouvel
   endpoint PaymentIntent natif ? Aucun support natif aujourd'hui.
   **Toujours ouvert.**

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
13. **Deep links** ❌ — aucun schéma défini. Nécessaires pour le retour de
    paiement Stripe Checkout (lié au point 4).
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
| 11 | **`POST /bookings` cassé (500)** — BUG-06 | **La marketplace ne fonctionne pas** | **🔴 Bloquante** |
| 12 | 4 contrôleurs non routés (`/wallets`, `/analytics`, `/insurance`, `/safescan`) → 404 — BUG-07 | Code mort trompeur pour le dev mobile | Moyenne |
| 13 | Bascule de rôle `sender ⇄ traveler` après inscription | Choix irréversible sans nouveau compte | Moyenne |
| 14 | Textes serveur non localisés (`matchReasons`, `title`/`message` des notifications) | App multilingue impossible sans retraduction | Moyenne |

> Les points **8, 9 et 10** ont été identifiés en auditant les contrôleurs
> réels : aucune route correspondante n'existe. **Apple et Google exigent la
> suppression de compte in-app** pour toute app proposant la création de compte —
> c'est un **risque de rejet en store**, à traiter avant publication.

---

## État de vérification par domaine (après PHASE 50-3)

| Domaine | État | Prêt à coder en Flutter ? |
|---|---|---|
| Auth (register/login, 3 rôles) | ✅ vérifié runtime | **Oui** |
| Profil / `users/me` | ✅ vérifié runtime | **Oui** |
| KYC (upload → submit → review) | ✅ vérifié runtime | **Oui** |
| Colis | ✅ vérifié runtime | **Oui** |
| Trajets | ✅ vérifié runtime | **Oui** |
| Matching | ✅ vérifié runtime | **Oui** |
| Support | ✅ vérifié runtime | **Oui** |
| Notifications | ✅ vérifié runtime | **Oui** |
| **Réservations** | 🔴 **cassé (500)** | **Non** |
| **Paiements / wallet / payout** | ⛔ non testé | **Non** |
| **Messagerie** | ⚠️ refus d'accès seuls | **Non** |
| **Litiges** | ⚠️ refus d'accès seuls | **Non** |

## Prochaine étape

**PHASE 50-3 est faite.** Le compte admin QA existe, le KYC voyageur est approuvé,
et le premier trajet du projet a été publié. Le verrou « compte admin » est levé.

**Le verrou restant est unique et net : BUG-06.**

1. **PHASE 50-4 — corriger `POST /bookings`** (`FOR UPDATE` + `LEFT JOIN`), **sans
   supprimer le verrou de capacité** du trajet.
2. Rejouer ensuite réservation → paiement → wallet → payout → messagerie → litige.
   Tant que ce n'est pas fait, les sections G à L restent des **lectures de code**.
3. Trancher **refresh token** et **paiement mobile** (§O.3, §O.4) : ces décisions
   structurent l'architecture Flutter et coûtent cher à changer après coup.

> Les statuts 🧪 et ❓ doivent passer à ✅ avant de coder l'écran correspondant.
> Un contrat honnête vaut mieux qu'un contrat complet : ne codez pas contre un 🧪.
>
> **Il est possible de démarrer Flutter sur auth + profil + KYC + colis + trajets
> + matching** — ces domaines sont vérifiés. Mais **pas** sur réservation/paiement.
