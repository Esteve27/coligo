# ColiGo — Rapport de session QA manuelle (PHASE 50-1)

**Date d'exécution :** 2026-07-16
**Phase :** PHASE 50-1 — QA manuelle + préparation contrat API mobile
**Checklist de référence :** [`docs/qa/critical-paths.md`](./critical-paths.md)
**Nature de la phase :** test, audit et documentation. **Aucun bug n'a été corrigé.**
Les corrections sont renvoyées à **PHASE 50-2**.

> **Règle d'honnêteté appliquée.** Un parcours n'est marqué `testé OK` que s'il a
> été **réellement exécuté** contre l'API en fonctionnement pendant cette session.
> Tout le reste reste `non testé`, avec les étapes prêtes à exécuter.

---

## 1. Environnement réellement constaté

L'audit de lancement a été fait sur la machine de développement, pas supposé.

| Élément | Constat | Source |
|---|---|---|
| Node | v24.13.1 | `node -v` |
| pnpm | 9.15.0 | `pnpm -v` |
| Docker CLI | v29.5.3 installé | `docker -v` |
| Docker **daemon** | **non démarré** (`dockerDesktopLinuxEngine` injoignable) | `docker ps` |
| PostgreSQL :5432 | **à l'écoute** (instance hors docker-compose) | `Test-NetConnection` |
| API :4000 | **à l'écoute et fonctionnelle** | `GET /api/v1/health` → 200 |
| Web :3000 | à l'écoute | `Test-NetConnection` |
| Flutter | **non installé** (`flutter: command not found`) | `flutter --version` |

**Conséquence importante :** le daemon Docker est arrêté, mais un PostgreSQL
répond quand même sur 5432 et l'API y est connectée. La base utilisée n'est donc
**pas** celle de `docker-compose.yml`. Voir le bug **BUG-04**.

### Build

| Build | Commande | Résultat |
|---|---|---|
| Backend | `pnpm --filter @coligo/backend-api build` | **OK (exit 0)**, exécuté dans cette session |
| Web | `pnpm --filter @coligo/web build` | **non ré-exécuté** ici (validé en LOT 49) |
| Admin | `pnpm --filter @coligo/admin build` | **non ré-exécuté** ici (validé en LOT 49) |

> Le build backend passe. **Un build vert ne garantit rien sur le contrat
> runtime** : BUG-01 ci-dessous compile parfaitement et casse malgré tout
> l'inscription web.

### Configuration réelle

- Préfixe API global : **`/api/v1`** — confirmé (`main.ts` → `setGlobalPrefix`).
  `GET /health` sans préfixe → **404** ; `GET /api/v1/health` → **200**.
- Swagger exposé sur **`/api/docs`** (hors préfixe `/api/v1`).
- JWT : `expiresIn: '7d'`, secret `JWT_ACCESS_SECRET`. **Aucun refresh token.**
- CORS dev par défaut : `localhost:3000`, `localhost:3001` (+ `127.0.0.1`).
- `EMAIL_PROVIDER=console` → emails journalisés en **`SKIPPED`**, aucun envoi réel.
  Comportement vérifié dans le code (`emails.service.ts`), **non testé en runtime**.
- `synchronize: true` hors production (schéma auto-généré).

---

## 2. Commandes exactes de lancement

```bash
# 1) PostgreSQL (nécessite le daemon Docker démarré — il ne l'était pas)
docker compose up -d postgres

# 2) Backend API   -> http://localhost:4000/api/v1  (Swagger: /api/docs)
pnpm dev:api

# 3) Web utilisateur -> http://localhost:3000
pnpm dev:web

# 4) Admin           -> http://localhost:3001
pnpm dev:admin

# Builds
pnpm --filter @coligo/backend-api build
pnpm --filter @coligo/web build
pnpm --filter @coligo/admin build

# Vérification de vie de l'API
curl http://localhost:4000/api/v1/health
```

**Ports :** API `4000` · Web `3000` · Admin `3001` · PostgreSQL `5432`.

**Attention (BUG-04) :** si vous démarrez PostgreSQL via `docker compose up -d`,
`apps/backend/api/.env` (`postgres:postgres`) **ne correspondra pas** aux
identifiants créés par le compose (`coligo:coligo_password`). Les deux doivent
être alignés avant toute QA sur base propre.

---

## 3. Préconditions et comptes

| Précondition | État |
|---|---|
| PostgreSQL accessible | OK (instance locale, hors compose) |
| API démarrée sur 4000 | OK |
| Compte utilisateur standard | Créé pendant la session (rôle `sender`) |
| **Compte voyageur** (`traveler`) | **Indisponible** — voir BUG-02 |
| **Compte admin** | **Non disponible pendant la session** — bloque les parcours admin |
| Stripe clés test | Non exercé (aucun appel de paiement réel) |

### Données de test créées pendant la session

Ces enregistrements sont des **données de test QA**, dans la base de
développement locale, identifiables par le domaine `@coligo.test` :

- 4 comptes `qa-phase50-*@coligo.test` / `qa-roletest-*` / `qa-webexact-*` (rôle `sender`)
- 1 colis « QA Phase50 test parcel » (Montreal → Paris, 2 kg, statut `published`)

Aucune donnée commerciale fictive n'a été créée. À purger avant toute recette.

---

## 4. Résultats par parcours

Légende : `testé OK` · `bug` · `bloquant` · `non testé`.

### A. Auth — **testé OK (intégralement)**

| # | Étape | Résultat attendu | Résultat réel | Statut |
|---|---|---|---|---|
| 1 | Inscription email neuf | 201, aucun `passwordHash` | 201, `passwordHash` absent | **testé OK** |
| 2 | Connexion valide | Token JWT | Token renvoyé, **HTTP 201** (pas 200) | **testé OK** |
| 3 | `GET /users/me` avec token | Profil sans `passwordHash` | 200, conforme | **testé OK** |
| 4 | Route protégée sans token | 401 | 401 | **testé OK** |
| 5 | `GET /users` avec token normal | 403 | 403 | **testé OK** |
| 6 | Mot de passe erroné | 401 | 401 | **testé OK** |

> `POST /auth/login` répond **201** (défaut NestJS pour un POST), pas 200.
> Ce n'est pas un bug, mais le client mobile **ne doit pas** tester `== 200`.

### B. Colis — **testé OK, avec BUG-03**

| # | Étape | Résultat attendu | Résultat réel | Statut |
|---|---|---|---|---|
| 1 | Créer un colis | 201, statut `published` | 201, `status: "published"` | **testé OK** |
| 2 | `GET /parcels` sans token | 401 | 401 | **testé OK** |
| 3 | Détail en tant que **propriétaire** | destinataire visible | `recipientName`/`recipientPhone` présents | **testé OK** |
| 4 | Détail en tant que **tiers** | destinataire masqué | **absents** ; `sender` projeté sans email/téléphone | **testé OK** |
| 5 | `senderId` ≠ token | Refus | Refusé — **400** (attendu 403) | **bug (BUG-03)** |
| 6 | `PATCH` colis d'autrui | Refus (403 attendu) | Refusé — **400** | **bug (BUG-03)** |
| 7 | `DELETE` colis d'autrui | Refus (403 attendu) | Refusé — **400** | **bug (BUG-03)** |
| 8 | `complianceConfirmed: false` | Refus | 400 | **testé OK** |

> La protection des données sensibles fonctionne **correctement**. Le problème
> est le **code HTTP** du refus, pas le refus lui-même.

### C. Trajets — **bloqué (BUG-02)**

| # | Étape | Résultat réel | Statut |
|---|---|---|---|
| 1 | Créer un trajet | **400 « Seul un voyageur peut publier un trajet. »** | **bloquant (BUG-02)** |
| 2 | `GET /trips` | 200 | **testé OK** |
| 3 | Détail / modification / projection voyageur | — | **non testé** (aucun trajet créable) |

### D. Matching — **partiellement testé**

| # | Étape | Résultat réel | Statut |
|---|---|---|---|
| 1 | `GET /matching/parcel/:id/suggestions` | 200, `[]` (aucun trajet en base) | **testé OK (route)** |
| 2 | Poids éliminatoire / pays / trajet passé / score / prix estimé | — | **non testé** — dépend de BUG-02 |

### E. Réservation — **non testé**

`GET /bookings` → 200 (`[]`). Création et cycle de vie **non testés** : dépendent
d'un trajet, donc de BUG-02.

### F. Paiement / wallet / payout — **partiellement testé**

| # | Étape | Résultat réel | Statut |
|---|---|---|---|
| 1 | `GET /payments/me/wallet` | 200, structure `summary` + `transactions` cohérente, tout à 0 | **testé OK (lecture)** |
| 2 | `GET /payouts` en tant que `sender` | **200 `[]`** — scoping correct, **pas une fuite** (vérifié dans `payouts.service.ts`) | **testé OK** |
| 3 | Paiement Stripe test, commission, frais, `PAYABLE` ≠ `PAID` | — | **non testé** (aucun appel Stripe émis) |

### G. KYC — **partiellement testé**

| # | Étape | Résultat réel | Statut |
|---|---|---|---|
| 1 | `GET /kyc/me` sans dossier | 200, **corps vide** (mobile : gérer `null`) | **testé OK** |
| 2 | Upload, magic bytes, > 8 Mo, accès tiers, review admin | — | **non testé** |

### H–J. Messagerie / Support / Litiges — **routes testées, parcours non testés**

`GET /messaging/conversations`, `/messaging/unread-count`, `/support-tickets/me`,
`/disputes/me` → **200** avec token. Envoi, signalement, tickets, litiges et
décisions admin : **non testés**.

### K. Notifications / emails — **partiellement testé**

`GET /notifications/me` → 200 `[]` ; `/notifications/me/unread-count` → 200.
Mode console/`SKIPPED` : **vérifié dans le code, non testé en runtime**.
**Aucun email réel n'a été envoyé pendant cette session.**

### L. Admin — **non testé (aucun compte admin)**

Contrôle d'accès négatif vérifié depuis un compte non-admin :

| Route | Résultat |
|---|---|
| `GET /admin/stats` | **403** |
| `GET /audit-logs` | **403** |
| `GET /support-tickets/admin/all` | **403** |

Les pages admin (users, bookings, payments, payouts, KYC, disputes, support,
message reports, audit logs, statistics) restent **non testées**.

---

## 5. Bugs trouvés

> ## 🔄 Mise à jour — PHASE 50-2 (2026-07-16)
>
> Les corrections ont été appliquées et **vérifiées au runtime** contre l'API en
> fonctionnement (rechargement à chaud du serveur `nest start --watch`).
>
> | Bug | Statut | Preuve |
> |---|---|---|
> | **BUG-01** | ✅ **Corrigé — vérifié runtime** | `POST /auth/register` avec `role` → **201** (était 400) |
> | **BUG-02** | ✅ **Corrigé — vérifié runtime** | inscription `role: "traveler"` → compte `traveler`, JWT porteur du rôle, garde de rôle des trajets franchi |
> | **BUG-03** | ✅ **Corrigé (update/delete) — vérifié runtime** | modification/suppression du colis d'autrui → **403** (était 400). ⚠️ Un cas subsiste, voir ci-dessous |
> | **BUG-04** | ✅ **Non confirmé — aucun défaut dans le dépôt** | `.env.example` **est** cohérent avec `docker-compose.yml` |
>
> **Aucun build n'a été lancé** (interdit en PHASE 50-2) : la vérification s'appuie
> sur le serveur de développement déjà démarré. **Les builds restent à exécuter**
> — voir §10.
>
> **Réserve honnête sur BUG-03 :** la création d'un colis *pour le compte d'un
> tiers* renvoie **toujours 400**. Le garde qui s'applique réellement est
> `account-access.service.ts:26` (`assertCanCreateParcel`), qui s'exécute **avant**
> `ParcelsService` et lève un `BadRequestException`. Le module `account-access`
> est **hors du périmètre autorisé** de cette phase : la correction n'a donc pas
> été appliquée. Voir §11.

### BUG-01 — ✅ CORRIGÉ (PHASE 50-2) — L'inscription web est cassée (contrat web ↔ API)

- **Constat reproduit :** le formulaire web envoie `role` dans le corps de
  `POST /auth/register` (`apps/web/src/app/register/page.tsx:116`, type
  `RegisterPayload` — `apps/web/src/lib/api.ts:17-25`, `role` **obligatoire**).
- `RegisterDto` (`apps/backend/api/src/modules/auth/dto/register.dto.ts`) **ne
  déclare aucun champ `role`**, et `main.ts` active
  `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })`.
- **Résultat réel :**
  ```json
  {"message":["property role should not exist"],"error":"Bad Request","statusCode":400}
  ```
- **Impact :** **aucun nouvel utilisateur ne peut s'inscrire depuis le web.**
  Le sélecteur de rôle affiché à l'inscription est **sans effet côté API**
  (`auth.service.ts` force `role: UserRole.SENDER`).
- **Non détecté par les builds** : les deux apps compilent, la rupture est au
  runtime sur le contrat JSON.
- **Décision PHASE 50-2 :** trancher entre (a) accepter `role` dans `RegisterDto`
  (limité à `sender`/`traveler`), ou (b) retirer `role` du payload web. **(a) est
  recommandé** car il résout aussi BUG-02.

> **✅ Correction appliquée (PHASE 50-2) — option (a).**
> `RegisterDto` accepte désormais `role`, **strictement limité** à `sender` ou
> `traveler` via `@IsIn(PUBLIC_REGISTRATION_ROLES)`, optionnel, défaut `sender`.
> Le design web est **inchangé** (il envoyait déjà le bon payload).
> **Vérifié au runtime :** payload web exact → **201**.

### BUG-02 — ✅ CORRIGÉ (PHASE 50-2) — Aucun utilisateur ne peut devenir voyageur

- `auth.service.ts` force `role: UserRole.SENDER` à l'inscription.
- `users.service.ts` **retire** `role` du payload pour tout non-admin
  (`sanitizeUpdateDtoForNonAdmin`, ligne ~227). **Vérifié :**
  `PATCH /users/:id {"role":"traveler"}` → réponse `"role":"sender"` (inchangé).
- `trips.service.ts:39` exige `traveler` ou `admin` → `POST /trips` **400**.
- **Impact :** le côté **voyageur de la marketplace est inaccessible** sans
  intervention admin en base. Aucun trajet ⇒ pas de matching, pas de réservation,
  pas de paiement. **La moitié du produit n'est pas exerçable**, et une app
  mobile aurait exactement le même mur.
- **Note positive :** ce filtrage est aussi ce qui **empêche l'escalade de
  privilèges** (voir §7). Le correctif doit ouvrir `sender ⇄ traveler` **sans
  jamais autoriser `admin`**.

> **✅ Correction appliquée (PHASE 50-2).**
> Le rôle est désormais **choisi à l'inscription** (`sender` ou `traveler`).
> `users.service.ts` reste **inchangé** : un utilisateur ne peut toujours pas
> modifier son rôle après coup, et `admin` reste impossible à s'attribuer.
>
> **Vérifié au runtime :** inscription `role: "traveler"` → `"role":"traveler"`
> dans la réponse **et dans le JWT** ; le garde de rôle des trajets
> (`account-access.service.ts:58`, « Seul un voyageur peut publier un trajet. »)
> est **franchi**.
>
> ⚠️ **Nuance importante et honnête.** Publier un trajet **reste refusé** pour ce
> compte, mais pour une **autre raison, légitime et préexistante** :
> ```json
> {"code":"TRAVELER_KYC_REQUIRED","message":"Votre identité doit être vérifiée avant de proposer un trajet.","action":"GO_TO_KYC"}
> ```
> C'est une **règle métier voulue** (`account-access.service.ts:78`), **non
> modifiée** (le KYC est hors périmètre). Le blocage de **rôle** est levé ; la
> **vérification d'identité** reste exigée par conception. La création effective
> d'un trajet ne pourra donc être testée qu'avec un voyageur **KYC approuvé**
> (nécessite une review admin).

### BUG-03 — ✅ CORRIGÉ (partiellement) — Ownership renvoie 400 au lieu de 403

- **Vérifié :** `parcels.service.ts` et `trips.service.ts` lèvent
  `BadRequestException` pour les violations de propriété (lignes ~272, ~305 pour
  parcels ; ~40, ~44, ~52 pour trips). **Aucun `ForbiddenException`** dans ces
  deux services.
- Les autres modules (bookings, disputes, support, messaging, kyc, notifications,
  users) utilisent bien `ForbiddenException` → **l'API est incohérente**.
- `docs/qa/critical-paths.md` exige explicitement « Ownership → 403 (et non 400) ».
- **Impact :** faible en sécurité (l'accès **est** refusé), réel pour le mobile :
  un client Flutter ne peut pas distinguer « données invalides » (400, à corriger
  dans le formulaire) de « interdit » (403, à traiter globalement).

> **✅ Correction appliquée (PHASE 50-2) — `ParcelsService`.**
> Les trois refus de propriété passent de `BadRequestException` à
> `ForbiddenException`. **Vérifié au runtime :**
>
> | Cas | Avant | Après |
> |---|---|---|
> | `PATCH /parcels/:id` d'autrui | 400 | **403** ✅ |
> | `DELETE /parcels/:id` d'autrui | 400 | **403** ✅ |
> | `POST /parcels` pour le compte d'autrui | 400 | **400** ⚠️ (voir ci-dessous) |
>
> **Non-régression vérifiée :** validation réelle toujours **400**
> (`complianceConfirmed: false`), ressource absente toujours **404**, et le
> **propriétaire modifie toujours son colis (200)**.
>
> ⚠️ **Cas restant, non corrigé et assumé.** `POST /parcels` avec un `senderId`
> tiers renvoie encore **400** : le refus provient de
> `account-access.service.ts:26` (`assertCanCreateParcel`), exécuté **avant**
> `ParcelsService`. Le correctif dans `parcels.service.ts:114` est donc
> **inatteignable** par ce chemin. Le module `account-access` étant **hors du
> périmètre autorisé**, la modification n'a **pas** été faite. → §11.
>
> **`trips.service.ts` non modifié** : BUG-03 était cadré sur les colis. Les
> refus de propriété des trajets renvoient donc **toujours 400**. → §11.

### BUG-04 — ✅ NON CONFIRMÉ — Identifiants PostgreSQL incohérents

- `docker-compose.yml` crée `coligo` / `coligo_password` / base `coligo`.
- `apps/backend/api/.env` et `.env` racine utilisent
  `postgresql://postgres:postgres@localhost:5432/coligo`.
- L'API fonctionne actuellement **parce qu'un PostgreSQL local hors compose**
  écoute sur 5432 (le daemon Docker est arrêté). Quiconque suit la procédure
  documentée (`docker compose up -d`) obtiendra un **échec de connexion**.
- **Impact :** la QA n'est pas reproductible sur une machine propre.

> **✅ Vérification PHASE 50-2 — aucun défaut dans le dépôt, aucune modification.**
> Contrôle des trois sources versionnées :
>
> | Fichier | Valeur | Verdict |
> |---|---|---|
> | `docker-compose.yml` | `coligo` / `coligo_password` / `coligo` | référence |
> | `.env.example` | `postgresql://coligo:coligo_password@localhost:5432/coligo` | **cohérent ✅** |
> | `docs/deployment/technical-deployment.md` | `cp .env.example .env`, Docker présenté comme facultatif | **cohérent ✅** |
>
> Aucune occurrence de `postgres:postgres` dans `docs/` ni `.env.example`.
> **L'écart n'existe que dans les fichiers `.env` réels locaux**, qui sont
> volontairement **non versionnés et non modifiables**. Le dépôt étant déjà
> cohérent, **rien n'a été modifié** (conformément à la consigne).
>
> **Ce que le développeur doit savoir :** le PostgreSQL local actuellement utilisé
> répond sur `postgres:postgres` et fonctionne. En passant à
> `docker compose up -d postgres`, il faudra aligner le `DATABASE_URL` du `.env`
> local sur `coligo:coligo_password`. **Ce n'est pas un bug applicatif.**

### BUG-05 — 🟡 MINEUR (documentaire) — `NEXT_PUBLIC_API_URL` racine sans `/api/v1`

- `.env` racine : `NEXT_PUBLIC_API_URL=http://localhost:4000` (**sans** `/api/v1`),
  alors que `.env.example` précise que l'URL **DOIT** inclure le préfixe.
- **Non bloquant, vérifié :** Next lit `apps/web/.env.local` et
  `apps/admin/.env.local`, qui contiennent tous deux la valeur **correcte**
  `http://localhost:4000/api/v1`. La valeur racine n'est pas consommée par le web.
- **Impact :** piège de configuration lors d'un déploiement ; le mobile devra de
  toute façon viser `/api/v1`.

---

## 6. Blocages

| # | Blocage | Effet sur la QA |
|---|---|---|
| 1 | **Aucun compte admin disponible** | Parcours L (admin) + review KYC, payouts, litiges, support admin **non testables** |
| 2 | ~~**Rôle `traveler` inatteignable** (BUG-02)~~ → **levé en PHASE 50-2**. Reste un **prérequis KYC** (par conception) pour publier un trajet : il faut un voyageur **KYC approuvé**, donc une review admin (blocage n°1). | Trajets → matching → réservation → paiement restent **non testables** tant qu'aucun compte admin n'existe |
| 3 | **Daemon Docker arrêté** | Impossible de valider la base « officielle » du compose (BUG-04) |
| 4 | **Stripe non exercé** | Parcours F volontairement non testé (aucun appel de paiement) |
| 5 | **Flutter non installé** | Normal en PHASE 50-1 ; à installer avant PHASE 50-3 |

---

## 7. Points vérifiés positivement (aucune régression)

Ces contrôles de sécurité ont été **réellement exécutés** et **passent** :

- **Aucune escalade de privilèges** : `PATCH /users/:id {"role":"admin"}` → rôle
  inchangé (`sender`) ; `{"trustScore":999}` → `trustScore` reste `50`.
- **Cloisonnement inter-utilisateurs** : `PATCH /users/:autre_id` → **403**.
- **Masquage des données sensibles** : un tiers ne voit ni `recipientName`, ni
  `recipientPhone` ; l'expéditeur est projeté sans email ni téléphone.
- **Aucun `passwordHash`** dans les réponses `register` / `login` / `me`.
- **Routes admin refusées** aux comptes non-admin (403).
- **`GET /payouts` correctement scopé** par rôle — le 200 pour un `sender` est un
  tableau vide, **pas** une fuite.
- **Aucun email réel envoyé.** Aucun appel Stripe. Aucun fichier KYC manipulé.

---

## 8. PHASE 50-2 — Corrections à prévoir

### Bugs bloquants — ✅ **TRAITÉS EN PHASE 50-2**

1. ~~**BUG-01**~~ — ✅ **corrigé** : `role` accepté (`sender`/`traveler` uniquement),
   défaut `sender`, `admin` rejeté. Vérifié runtime (201).
2. ~~**BUG-02**~~ — ✅ **corrigé** : le rôle `traveler` est choisi à l'inscription.
   Vérifié runtime. *Le prérequis KYC pour publier un trajet demeure — par
   conception, non modifié.*

### Bugs importants

3. **BUG-03** — ✅ **partiellement corrigé** : `parcels.service.ts` (update/delete)
   renvoie **403**, vérifié runtime. **Restent en 400** : la création de colis pour
   autrui (`account-access.service.ts`) et les refus de propriété des trajets
   (`trips.service.ts`) — **hors périmètre 50-2**, voir §11.
4. ~~**BUG-04**~~ — ✅ **non confirmé** : le dépôt est cohérent, aucune correction
   nécessaire. Seul le `.env` local (non versionné) diverge.

### Améliorations API mobile

5. **Refresh token** — absent. JWT 7 jours, expiration = déconnexion sèche.
6. **`GET /kyc/me`** renvoie un corps vide (pas `{}`/`null` explicite).
7. **Pas de `POST /auth/logout`** — déconnexion purement côté client.
8. **Pagination** — aucune sur `/parcels`, `/trips`, `/notifications/me` : à
   confirmer avant d'afficher des listes en mobile.

### Points à confirmer

9. Créer un **compte admin de QA** documenté pour rendre le parcours L testable.
   **Devenu le blocage n°1** : sans admin, aucun voyageur ne peut être KYC-approuvé,
   donc aucun trajet ne peut exister, donc C/D/E/F restent non testables.
10. Rejouer les parcours **C, D, E, F, G, H, I, J, L** — désormais **débloqués côté
    rôle**, mais toujours conditionnés au point 9.
11. Confirmer le comportement email `console` → `SKIPPED` **en runtime**.

### Risques avant Flutter

- ~~**Le contrat d'inscription est cassé**~~ → ✅ **levé en PHASE 50-2** :
  l'inscription accepte `role` et fonctionne (vérifié runtime).
- **Dérive de contrat web ↔ API non détectée par les builds** : BUG-01/BUG-03
  montrent que « build vert » ≠ « API conforme ». Le mobile a besoin d'un contrat
  figé — voir [`docs/mobile/mobile-api-contract.md`](../mobile/mobile-api-contract.md).
- **Cœur de la marketplace toujours jamais exercé de bout en bout** : le chemin
  trajet → matching → réservation → paiement → livraison n'a **toujours pas** été
  validé en runtime. **Reste le risque n°1 du projet**, désormais conditionné à un
  compte admin + un voyageur KYC-approuvé.

---

## 9. Traçabilité

**PHASE 50-1** (audit) — session `curl` contre `http://localhost:4000/api/v1` le
2026-07-16. Aucun code, package, dépendance ni état Git modifié ; documents créés.

**PHASE 50-2** (corrections) — 3 fichiers backend modifiés :

- `apps/backend/api/src/modules/auth/dto/register.dto.ts`
- `apps/backend/api/src/modules/auth/auth.service.ts`
- `apps/backend/api/src/modules/parcels/parcels.service.ts`

Non modifiés : `apps/web/**` (le design et le payload étaient déjà corrects),
`apps/admin/**`, `apps/mobile/**`, `package.json`, `pnpm-lock.yaml`, tout fichier
`.env` réel, et les modules paiement / payout / KYC / matching / litiges / support.

---

## 10. Commandes à exécuter (non lancées en PHASE 50-2)

Les builds étaient **interdits** en PHASE 50-2 ; la vérification s'est appuyée sur
le serveur de dev déjà démarré (rechargement à chaud). **À lancer pour confirmer :**

```bash
pnpm --filter @coligo/backend-api build
pnpm --filter @coligo/web build
pnpm --filter @coligo/admin build
```

### Rejouer les vérifications runtime de PHASE 50-2

```bash
# BUG-01 — doit renvoyer 201 (et non 400)
curl -i -X POST http://localhost:4000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"firstName":"QA","lastName":"Test","email":"qa-b01@coligo.test","password":"QaPhase50!2026","role":"sender","country":"Canada","city":"Montreal"}'

# Sécurité — doit renvoyer 400 « Le rôle doit être « sender » ou « traveler ». »
curl -i -X POST http://localhost:4000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"firstName":"QA","lastName":"Adm","email":"qa-adm@coligo.test","password":"QaPhase50!2026","role":"admin"}'

# BUG-02 — doit renvoyer un compte "role":"traveler"
curl -i -X POST http://localhost:4000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"firstName":"QA","lastName":"Trav","email":"qa-trav@coligo.test","password":"QaPhase50!2026","role":"traveler"}'

# BUG-03 — avec le token d'un TIERS sur le colis d'autrui : doit renvoyer 403
curl -i -X PATCH http://localhost:4000/api/v1/parcels/<PARCEL_ID> \
  -H "Authorization: Bearer <TOKEN_TIERS>" \
  -H "Content-Type: application/json" -d '{"title":"tentative"}'
```

> ⚠️ `POST /auth/register` est limité à **5 requêtes / minute** (429 au-delà).

---

## 11. Restes assumés (hors périmètre PHASE 50-2)

À arbitrer dans une phase ultérieure — **volontairement non corrigés** :

| # | Sujet | Fichier | Raison |
|---|---|---|---|
| 1 | Création de colis pour autrui → **400** au lieu de 403 | `account-access.service.ts:26` | Module `account-access` hors périmètre autorisé |
| 2 | Publication de trajet pour autrui → **400** au lieu de 403 | `account-access.service.ts:62` | Idem |
| 3 | Refus de propriété des trajets → **400** | `trips.service.ts` | BUG-03 était cadré sur les colis |
| 4 | Contrôle de rôle dupliqué (mort) | `trips.service.ts:40` | Doublon de `account-access.service.ts:58`, jamais atteint ; inoffensif |

> **Conséquence pour le mobile :** l'API n'est **pas encore totalement homogène**
> sur 400 vs 403. Le contrat mobile le signale explicitement.
