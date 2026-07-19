# ColiGo — Rapport de session QA manuelle (PHASE 50-1 → 50-3)

**Date d'exécution :** 2026-07-16
**Phase initiale :** PHASE 50-1 — QA manuelle + préparation contrat API mobile
**Checklist de référence :** [`docs/qa/critical-paths.md`](./critical-paths.md)
**Nature de la phase :** test, audit et documentation. **Aucun bug n'a été corrigé.**
Les corrections sont renvoyées à **PHASE 50-2**.

> **Règle d'honnêteté appliquée.** Un parcours n'est marqué `testé OK` que s'il a
> été **réellement exécuté** contre l'API en fonctionnement pendant cette session.
> Tout le reste reste `non testé`, avec les étapes prêtes à exécuter.

> ## 📌 Historique des phases
>
> | Phase | Objet | Résultat |
> |---|---|---|
> | **50-1** | Audit + QA manuelle | 5 bugs identifiés, contrat API mobile créé |
> | **50-2** | Corrections bloquantes | BUG-01/02 corrigés, BUG-03 partiel, BUG-04 non confirmé |
> | **50-3** | Compte admin QA + marketplace | **§12 ci-dessous** — 1 bloquant trouvé ([`phase-50-3-bugs.md`](./phase-50-3-bugs.md)) |
>
> **Lecture rapide de l'état réel :** l'auth, le KYC, les trajets, les colis, le
> matching, le support, les notifications et l'admin sont **vérifiés au runtime**.
> **La réservation est cassée (500)** → paiement, wallet, payout, messagerie et
> litiges restent **non testés**.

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
| Flutter | **non installé** (`flutter: command not found`) — _installé depuis, PHASE 66 : Flutter 3.44.6 + Android toolchain OK, `analyze`/`test` verts ; voir [`../mobile/phase-66-flutter-install-analyze.md`](../mobile/phase-66-flutter-install-analyze.md)_ | `flutter --version` |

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

---

# 12. PHASE 50-3 — QA marketplace complète

**Date :** 2026-07-16 · **Nature :** QA runtime. **Aucun code modifié.**
**Bugs détaillés :** [`phase-50-3-bugs.md`](./phase-50-3-bugs.md)

## 12.1 Environnement

| Élément | État |
|---|---|
| API `:4000` + préfixe `/api/v1` | ✅ `GET /api/v1/health` → 200 |
| Swagger `/api/docs` | ✅ 200 |
| Web `:3000` / Admin `:3001` | ✅ 200 / 200 |
| PostgreSQL | ✅ **PostgreSQL 18 local** (service `postgresql-x64-18`), **pas** le compose |
| Daemon Docker | ❌ toujours arrêté (sans impact : base locale disponible) |
| `EMAIL_PROVIDER` | `console` → `skipped`, **aucun email réel envoyé** |

## 12.2 Comptes QA créés (locaux, développement uniquement)

Mot de passe commun **de test local, non secret** : `QaPhase50!2026`

| Rôle | Email | Création |
|---|---|---|
| sender | `qa-sender-phase50@coligo.test` | `POST /auth/register` (`role: sender`) |
| traveler | `qa-traveler-phase50@coligo.test` | `POST /auth/register` (`role: traveler`) — **KYC approuvé** |
| **admin** | `qa-admin-phase50@coligo.test` | inscrit en `sender` puis **promu via SQL local** |

**Promotion admin — méthode locale assumée** (aucune inscription publique admin,
aucune route ajoutée, aucun code de sécurité contourné) :

```sql
-- BASE LOCALE DE DÉVELOPPEMENT UNIQUEMENT — jamais en production
UPDATE users SET role='admin' WHERE email='qa-admin-phase50@coligo.test';
```

> ⚠️ Ce compte est **strictement local**. Le mot de passe est un mot de passe de
> test sans valeur ; aucun secret réel n'est présent dans ce dépôt.

## 12.3 Résultats par parcours

| # | Parcours | Statut | Détail |
|---|---|---|---|
| A | **Auth 3 rôles** | ✅ **testé OK** | register/login sender, traveler, admin → 201 ; rôle correct dans la réponse **et le JWT** |
| A2 | **Matrice d'accès admin** | ✅ **testé OK** | sender/traveler → **403** sur `/admin/stats`, `/users`, `/audit-logs` ; admin → **200** |
| A3 | **Admin impossible via register** | ✅ **testé OK** | `role: "admin"` → **400** (rejet, cf. 50-2) |
| G | **KYC complet** | ✅ **testé OK** | voir 12.4 |
| C | **Publication trajet** | ✅ **testé OK** | **1er trajet du projet publié** — 201, `status: published`, `availableWeightKg: 20` |
| C2 | Sender ne peut pas publier de trajet | ✅ **testé OK** | **400** « Seul un voyageur peut publier un trajet. » *(code 400 ≠ 403 → BUG-08)* |
| C3 | Projection voyageur | ✅ **testé OK** | aucun email/téléphone exposé sur `GET /trips/:id` |
| B | **Publication colis** | ✅ **testé OK** | 201, `status: published` |
| D | **Matching** | ✅ **testé OK** | voir 12.5 |
| E | **Réservation** | 🔴 **BLOQUANT** | `POST /bookings` → **500** — **BUG-06** |
| F | **Paiement / wallet / payout** | ⛔ **non testé** | inatteignable sans réservation. `GET /payments/me/wallet` → 200 (structure vide) |
| H | **Messagerie** | ⚠️ **partiel** | non-participant → **403** (lecture **et** envoi) ✅ ; conversation réelle **non testée** (BUG-06) |
| I | **Support** | ✅ **testé OK** | voir 12.6 |
| J | **Litiges** | ⚠️ **partiel** | litige sur réservation d'autrui → **403** ✅ ; ouverture réelle **non testée** (BUG-06) |
| K | **Notifications / emails** | ✅ **testé OK** | voir 12.7 |
| L | **Admin** | ✅ **testé OK** | **19 endpoints** sondés — voir 12.8 |

## 12.4 KYC — parcours complet ✅

| # | Étape | Résultat réel |
|---|---|---|
| 1 | Upload PNG (`document_front`) | **201** — `{fileId, kind, mimeType, sizeBytes}`, **aucun `storagePath`** ✅ |
| 2 | Upload JPEG (`selfie_with_document`) | **201** ✅ |
| 3 | Fichier texte renommé `.png` | **400** « Format de fichier non reconnu » — **magic bytes vérifiés** ✅ |
| 4 | PDF en `selfie_with_document` | **400** « doit être une image JPG ou PNG » ✅ |
| 5 | PDF en `document_front` | **201** (accepté, conforme) ✅ |
| 6 | `kind` invalide | **400** ✅ |
| 7 | `POST /kyc/submit` | **201**, `status: pending` ✅ |
| 8 | Lecture fichier **propriétaire** | **200**, `image/png`, 70 octets ✅ |
| 9 | Lecture fichier **tiers** | **403** « Accès refusé à ce fichier. » ✅ |
| 10 | Lecture fichier **admin** | **200** ✅ |
| 11 | Review par un **tiers** | **403** ✅ |
| 12 | **Review admin → `approved`** | **200**, `status: approved` ✅ |
| 13 | `isKycVerified` du voyageur | passe à **`true`** ✅ |
| 14 | Notifications | « Vérification d'identité soumise » puis « KYC approuvé » ✅ |
| 15 | Email d'approbation | **`skipped`** — aucun envoi réel ✅ |

**Fichiers de test :** PNG 1×1 et JPEG 1×1 générés localement dans le scratchpad,
**hors dépôt**, sans aucune donnée personnelle. Aucune vraie pièce d'identité.
`FILE_STORAGE_DRIVER=local`, **aucun appel Azure**.

> **Note de méthode :** le premier upload a échoué en `HTTP 000` — c'était une
> **erreur de l'outil de test** (curl Windows ne comprend pas les chemins MSYS
> `/c/...`), **pas un bug de l'API**. Corrigé en passant des chemins `C:/...`.

## 12.5 Matching ✅

`GET /matching/parcel/:id/suggestions` (propriétaire) → **200**, 1 suggestion :

```json
{
  "score": 100, "matchScore": 100, "isCompatible": true,
  "availableWeightKg": 20, "estimatedPriceUsd": 18.99,
  "reasons": { "sameDepartureCountry": true, "sameArrivalCountry": true,
               "sameDepartureCity": true, "sameArrivalCity": true,
               "enoughWeight": true, "acceptedCategory": true },
  "matchReasons": ["Pays de départ et d’arrivée compatibles", "Même ville de départ",
                   "Même ville d’arrivée", "Capacité disponible suffisante",
                   "Catégorie acceptée"]
}
```

| Vérification | Résultat |
|---|---|
| Sens colis → trajets | ✅ 200, trajet compatible listé |
| Sens trajet → colis | ✅ 200 |
| **Destinataire masqué au voyageur** | ✅ ni `recipientName` ni `recipientPhone` |
| **Suggestions du colis d'autrui** | ✅ **403** — aucune fuite |
| Prix estimé | ✅ `18.99` = 2 kg × **7** (prix/kg du **trajet**) + 4,99 fixe |
| Poids éliminatoire / trajet passé / pays différents | ⛔ **non testé** (un seul trajet en base) |

## 12.6 Support — parcours complet ✅

| # | Étape | Résultat réel |
|---|---|---|
| 1 | Création ticket (sender) | **201**, `status: open` ✅ |
| 2 | Ticket d'autrui (traveler) | **403** « Vous ne pouvez consulter que vos propres tickets support. » ✅ |
| 3 | Note **interne** admin (`isInternalNote: true`) | **201** ✅ |
| 4 | Réponse **publique** admin | **201** ✅ |
| 5 | **Note interne exposée à l'utilisateur ?** | ✅ **NON — non exposée** (contrôle critique) |
| 6 | Réponse publique visible par l'utilisateur | ✅ oui |
| 7 | Admin voit la note interne | ✅ oui (normal) |
| 8 | `PATCH /admin/:id/status` | **200** ✅ |
| 9 | Notification utilisateur | « Réponse du support ColiGo » ✅ |

> ⚠️ **DOC-01** : le champ est **`isInternalNote`** (et non `isInternal`), et
> `description` **n'a aucun `MinLength`** — contrairement à ce qu'affirme
> `critical-paths.md`. Un ticket de 10 caractères est accepté (**201**).

## 12.7 Notifications / emails ✅

| Étape | Résultat |
|---|---|
| `GET /notifications/me` | **200**, notifications réelles (KYC, support) ✅ |
| `unread-count` | **200** — `{"unread":2}` → `{"unread":0}` après lecture ✅ |
| `PATCH /notifications/:id/read` | **200** ✅ |
| **Notification d'autrui** | **403** ✅ |
| `PATCH /notifications/me/read-all` | **200** ✅ |
| Email mode console | **`skipped`** ✅ — **aucun faux « envoyé »** produit par cette session |

> **OBS-01** : 2 emails `sent` **préexistants** (24/06 et 08/07) vers l'adresse
> personnelle du développeur subsistent en base. Antérieurs à cette session.

## 12.8 Admin — parcours L ✅ (jamais testé avant)

19 endpoints sondés avec le compte admin QA — **tous 200** :

`/admin/stats` · `/admin/revenue` · `/admin/activity` · `/admin/risk-center` ·
`/users` · `/bookings` · `/parcels` · `/trips` · `/payments` · `/payouts` ·
`/kyc` · `/disputes` · `/support-tickets/admin/all` · `/support-tickets/admin/stats` ·
`/messaging/reports` · `/audit-logs` · `/emails/admin/stats` · `/emails/admin/logs`

**Exception : `/analytics` → 404** (ainsi que `/insurance`, `/safescan`,
`/wallets`) → **BUG-07** : contrôleurs jamais routés.

> Seules les **API** admin sont testées. Les **pages** de l'interface admin
> (rendu, tableaux, modales de confirmation) restent **non testées** — cela exige
> un navigateur.

## 12.9 Bugs trouvés

| # | Gravité | Résumé |
|---|---|---|
| **BUG-06** | 🔴 **BLOQUANT** | `POST /bookings` → **500** (`FOR UPDATE` + `LEFT JOIN` refusé par PostgreSQL). **Aucune réservation créable.** |
| **BUG-07** | 🟠 important | 4 contrôleurs non routés → 404 (`analytics`, `insurance`, `safescan`, `wallets`) |
| **BUG-08** | 🟠 important | Ownership en **400** au lieu de 403 (paiements, création trajet/colis) |
| **BUG-09** | 🟡 mineur | Champs KYC hérités `documentFrontUrl`/`selfieUrl` exposés à `null` |
| **DOC-01** | 📄 doc | `critical-paths.md` annonce une validation support inexistante |

## 12.10 Blocages

| # | Blocage | Effet |
|---|---|---|
| 1 | **BUG-06** — réservation impossible | Bloque **E, F, H, J** : paiement, wallet, payout, messagerie, litiges |
| 2 | Un seul trajet en base | Règles d'exclusion du matching (poids, date passée, pays) non testées |
| 3 | Interface admin non ouverte | Parcours L validé côté **API** seulement |
| 4 | Stripe non exercé | Aucun appel de paiement — conforme aux consignes |

> ~~Blocage « aucun compte admin »~~ → **levé en 50-3**.
> ~~Blocage « rôle traveler »~~ → **levé en 50-2**.
> **Le seul verrou restant est BUG-06.**

## 12.11 Données de test créées — à purger

Toutes en base **locale de développement** :

| Type | Identification | Quantité |
|---|---|---|
| Comptes QA 50-3 | `qa-sender-phase50@`, `qa-traveler-phase50@`, `qa-admin-phase50@coligo.test` | 3 (dont **1 admin**) |
| Comptes QA 50-1/50-2 | `qa-phase50-*`, `qa502-*`, `qa-roletest-*`, `qa-webexact-*` `@coligo.test` | ~10 |
| Trajet | Montreal → Paris, 20 kg, 01/09/2026 | 1 |
| Colis | « QA Phase50-3 colis marketplace » + « QA Phase50 test parcel » | 2 |
| Dossier KYC | voyageur QA, `approved`, 4 fichiers (PNG/JPEG/PDF) | 1 |
| Tickets support | « QA Phase50-3 ticket support » (+ 1 doublon de test) | 2 |
| Notifications | KYC soumis/approuvé, réponse support | ~4 |

**Requête de purge suggérée (base locale uniquement, à exécuter en 50-4) :**

```sql
-- BASE LOCALE DE DÉVELOPPEMENT UNIQUEMENT
-- Vérifier le périmètre AVANT suppression :
SELECT id, email, role FROM users WHERE email LIKE '%@coligo.test';
```

> ⚠️ **Le compte admin QA doit être supprimé** avant toute mise en recette ou en
> production. Il ne doit exister que sur un poste de développement.
> ⚠️ Les fichiers KYC de test sont dans le stockage privé local
> (`FILE_STORAGE_DRIVER=local`) : les purger avec les dossiers associés.

## 12.12 Prochaine étape — PHASE 50-4

1. **BUG-06 en priorité absolue** — sans lui, la marketplace n'existe pas.
   Réparer **sans supprimer** le verrou de capacité du trajet.
2. Rejouer ensuite **E → F → H → J** : réservation, paiement (test Stripe),
   wallet, payout (`PAYABLE` ≠ `PAID`), messagerie, litige.
3. BUG-08 (403), BUG-07 (contrôleurs morts), BUG-09, DOC-01.
4. Purger les données de test **et le compte admin QA**.

> ✅ **Fait en PHASE 50-4 — voir §13.**

---

# 13. PHASE 50-4 — Corrections marketplace après QA complète

**Date :** 2026-07-16 · **Nature :** corrections + QA runtime.
**Bugs :** [`phase-50-3-bugs.md`](./phase-50-3-bugs.md)

> **Aucun build lancé** (interdit en 50-4). Vérifications faites sur le serveur de
> dev déjà démarré (rechargement à chaud). **Builds à lancer : voir §13.8.**

## 13.1 Corrections appliquées

| Bug | Statut | Correction |
|---|---|---|
| **BUG-06** | ✅ **corrigé** | `relations: { traveler: true }` retiré de la requête verrouillée. **Verrou conservé.** |
| **BUG-08** | ✅ **corrigé** | 11 refus d'autorisation → `ForbiddenException` (403) dans 4 fichiers |
| **BUG-07** | ✅ **Option B** | Contrôleurs *stubs* **non routés**, documentés hors MVP |
| **BUG-09** | ⏸️ **reporté** | Refonte du module KYC requise — hors périmètre |
| **DOC-01** | ✅ **corrigé** | `critical-paths.md` Parcours 9 |

## 13.2 BUG-06 — réservation ✅ **testé OK**

`POST /bookings` : **500 → 201**.

| Vérification | Résultat réel |
|---|---|
| Création | **201** ✅ |
| Statut initial | `pending` / `unpaid` ✅ |
| Montants (backend) | `priceUsd` **18.99** = transport 14 + fixe 4,99 ; commission **2,10** (15 % de 14) ; payout **11,90** ✅ |
| `senderId` / `travelerId` | conformes ✅ |
| Capacité du trajet | **20 → 18** ✅ |
| Statut du colis | → `booked` ✅ |
| Codes pickup/delivery | générés ✅ |
| Accès sender / traveler / **tiers** / admin | 200 / 200 / **403** / 200 ✅ |
| Notification | « Nouvelle réservation » ✅ |
| Emails | **`skipped`** — aucun envoi réel ✅ |

### Le verrou de capacité est **conservé et prouvé**

**Test de concurrence** — deux `POST /bookings` **simultanés** de 6 kg sur un
trajet de **10 kg** :

```
requête A -> HTTP 201
requête B -> HTTP 400  "Le poids disponible du trajet est insuffisant pour ce colis"
capacité finale = 4    (= 10 - 6 ; jamais négative, jamais restée à 10)
```

➡️ Les transactions restent **sérialisées** par `FOR UPDATE`. **Aucune
surréservation** : le 500 n'a pas été échangé contre un overbooking.

**Autres garde-fous vérifiés :** capacité insuffisante → **400** + capacité
inchangée · doublon colis/trajet → **400**.

## 13.3 Paiement / wallet / payout — ⚠️ **partiellement testé**

| # | Étape | Résultat |
|---|---|---|
| 1 | `GET /payments/me/wallet` (sender & traveler) | **200**, structure cohérente ✅ |
| 2 | Paiement d'une réservation `pending` | **400** « autorisé seulement après acceptation » — règle métier ✅ |
| 3 | `PATCH /bookings/:id` `accepted` par le **sender** | **403** ✅ (seul le voyageur peut) |
| 4 | Acceptation par le **voyageur** | **200**, `status: accepted` ✅ |
| 5 | `POST /payments/bookings/:id/initiate` | **201** ✅ — paiement créé, `status: requires_action` |
| 6 | Montants du paiement | 18,99 / fixe 4,99 / commission 2,10 / payout 11,90 ✅ |
| 7 | **Session Stripe Checkout de test** | ✅ **créée réellement** — `cs_test_…` + URL `checkout.stripe.com` (**mode test**, `sk_test_`, **zéro `sk_live`**) |
| 8 | Secrets exposés dans la réponse | ✅ **aucun** |
| 9 | **Complétion du paiement** | ⛔ **NON TESTÉ** — exige un navigateur + carte test sur la page hébergée Stripe |
| 10 | Payout : `POST /payouts/bookings/:id/prepare` avant paiement | **400** « ne peut être préparé que pour un paiement au statut PAID » ✅ |
| 11 | `GET /payouts` traveler / admin | 200 `[]` / 200 ✅ |
| 12 | **Wallet voyageur — aucun faux « payé »** | ✅ `releasedUsd: 0`, `availableUsd: 0`, `inactiveUsd: 11.9` — **rien n'est présenté comme versé** |
| 13 | Cycle `PAYABLE → PROCESSING → PAID` | ⛔ **NON TESTÉ** — dépend du point 9 |

> **Blocage honnête.** Stripe Checkout est une **page hébergée** : la complétion
> exige un navigateur et la carte test `4242…`. Impossible en curl. **Aucun
> paiement réel n'a eu lieu ; aucun statut `PAID` n'a été simulé.**

## 13.4 Messagerie — ✅ **testé OK**

| # | Étape | Résultat |
|---|---|---|
| 1 | Conversations (sender & traveler) | **200** ✅ |
| 2 | Envoi message **sender** | **201** ✅ |
| 3 | Réponse **traveler** | **201** ✅ |
| 4 | Liste des messages (2 messages) | **200** ✅ |
| 5 | **Non-participant** (lecture) | **403** ✅ |
| 6 | Signaler le message d'autrui | **200** ✅ |
| 7 | **Signaler son propre message** | **400** refusé ✅ |
| 8 | `GET /messaging/reports` (admin) | **200**, signalement visible ✅ |
| 9 | `unread-count` | **200** ✅ |
| 10 | **Fuite email / téléphone** | ✅ **aucune** — `sender`/`recipient` projetés en `firstName`/`lastName` |
| 11 | **Analyse IA interne** (`aiReason`, `aiRiskLevel`, `aiAnalysis`) | ✅ **jamais exposée** — absente des clés du message |

## 13.5 Litiges — ✅ **testé OK** (décisions financières exclues)

| # | Étape | Résultat |
|---|---|---|
| 1 | Preuve `javascript:alert(1)` | **400** « must be a URL address » ✅ |
| 2 | Ouverture par un **tiers** | **403** ✅ |
| 3 | Ouverture par un **participant** + preuve `https://` | **201** ✅ |
| 4 | Statut de la réservation | → **`disputed`** ✅ |
| 5 | `PATCH /disputes/:id/review` (admin) | **200**, `status: under_review` ✅ |
| 6 | **`release_traveler_payment` sans livraison confirmée** | ✅ **400 REFUSÉ** — « Le paiement voyageur ne peut être libéré que si la livraison a été confirmée » |
| 7 | Résolution par un **non-admin** | **403** ✅ |
| 8 | Payouts créés à tort | ✅ **aucun** |
| 9 | `refund_sender` / `partial_refund` | ⛔ **NON TESTÉ** — exigent un paiement réellement encaissé (§13.3) |

> **Le garde-fou le plus important du produit tient** : impossible de libérer le
> paiement d'un voyageur sans livraison confirmée. Aucune fausse livraison,
> aucun faux payout.
>
> **Précision méthodologique.** `PATCH /disputes/:id/review` **ne prend aucun
> `@Body()`** : il bascule seulement en `under_review`. Une `adminNote` envoyée à
> cet endpoint est ignorée — **ce n'est pas un bug**, la note s'ajoute via
> `resolve`. Vérifié en base : `adminNote = NULL`, cohérent.

## 13.6 BUG-08 — codes HTTP ✅ **testé OK**

**Autorisation → 403 :**

```
sender publie un trajet          -> 403
colis pour le compte d'autrui    -> 403
trajet d'autrui : PATCH          -> 403
sender avance statut livraison   -> 403
```

**Non-régression — métier → 400, absent → 404 :**

```
paiement d'une résa non acceptée -> 400
capacité insuffisante            -> 400
ressource introuvable            -> 404
```

## 13.7 Bugs restants

| # | Sujet | Statut |
|---|---|---|
| **BUG-09** | Champs KYC hérités `null` | ⏸️ reporté — refonte KYC requise, **aucune fuite** |
| **BUG-07** | 4 contrôleurs *stubs* | ✅ décision : **non routés** (hors MVP). Suppression à envisager |
| — | Complétion paiement Stripe | ⛔ non testé — **exige un navigateur** |
| — | `refund_sender` / `partial_refund` / cycle payout | ⛔ non testés — dépendent du paiement encaissé |
| — | `trips.service.ts:40/:44` | Contrôle de rôle dupliqué **inatteignable** (400), inoffensif |
| — | Règles d'exclusion du matching | ⛔ non testées (poids/date passée/pays) |
| — | Interface **web/admin** (navigateur) | ⛔ non testée — API seulement |

## 13.8 Commandes

```bash
# Builds (NON lancés en 50-4 — à exécuter pour confirmer)
pnpm --filter @coligo/backend-api build
pnpm --filter @coligo/web build
pnpm --filter @coligo/admin build
```

**Rejouer la preuve BUG-06 (réservation + verrou) :**

```bash
# 1) Réservation nominale -> 201 attendu
curl -i -X POST http://localhost:4000/api/v1/bookings \
  -H "Authorization: Bearer <TOKEN_SENDER>" -H "Content-Type: application/json" \
  -d '{"parcelId":"<PARCEL_ID>","tripId":"<TRIP_ID>"}'

# 2) Preuve du verrou : 2 réservations SIMULTANÉES qui dépassent la capacité
#    -> exactement une 201, une 400, capacité jamais négative
curl -s -o /dev/null -w "A=%{http_code}\n" -X POST http://localhost:4000/api/v1/bookings \
  -H "Authorization: Bearer <TOKEN_SENDER>" -H "Content-Type: application/json" \
  -d '{"parcelId":"<COLIS_A>","tripId":"<TRIP_10KG>"}' &
curl -s -o /dev/null -w "B=%{http_code}\n" -X POST http://localhost:4000/api/v1/bookings \
  -H "Authorization: Bearer <TOKEN_SENDER>" -H "Content-Type: application/json" \
  -d '{"parcelId":"<COLIS_B>","tripId":"<TRIP_10KG>"}' &
wait

# 3) BUG-08 : refus d'autorisation -> 403
curl -i -X PATCH http://localhost:4000/api/v1/trips/<TRIP_ID> \
  -H "Authorization: Bearer <TOKEN_TIERS>" -H "Content-Type: application/json" -d '{"notes":"x"}'
```

## 13.9 Données de test créées en 50-4 (à purger)

S'ajoutent à celles de §12.11, toutes en base **locale** :

| Type | Identification | Quantité |
|---|---|---|
| Réservations | dont 1 sur le trajet Montreal→Paris (`disputed`) et 1 sur le trajet de concurrence | 2 |
| Trajet | « concurrence » Montreal→Paris 10 kg (01/10/2026) | 1 |
| Colis QA 50-4 | « 19kg », « concurrent A 6kg », « concurrent B 6kg » | 3 |
| Paiement | 1 en `requires_action` + **1 session Stripe test** `cs_test_…` (expire seule) | 1 |
| Messages | 2 (dont 1 signalé) | 2 |
| Litige | 1 en `under_review` | 1 |

> ⚠️ Rappel : **le compte admin QA `qa-admin-phase50@coligo.test` doit être
> supprimé** avant toute recette. La session Stripe est en **mode test** et
> expire d'elle-même — aucun encaissement.

## 13.10 Prochaine étape

1. **Lancer les 3 builds** (§13.8) — non lancés ici.
2. **Compléter un paiement Stripe test dans un navigateur** (carte `4242 4242
   4242 4242`) pour débloquer : `PAID` → payout `PAYABLE` → `PROCESSING` →
   `PAID`, `refund_sender`, `partial_refund`, `release_traveler_payment` après
   livraison confirmée. **C'est le dernier maillon non validé.**
3. Tester l'**interface web/admin** dans un navigateur (jamais fait).
4. BUG-09 et suppression des contrôleurs *stubs* (BUG-07) — hors urgence.
5. **Purger les données de test et le compte admin QA.**
6. Flutter : auth, profil, KYC, colis, trajets, matching, **réservation**,
   messagerie, support, notifications et litiges sont désormais **vérifiés au
   runtime**. Seule la **complétion du paiement** reste à confirmer.

> ✅ **Fait en PHASE 50-5 — voir §14.**

---

# 14. PHASE 50-5 — Validation paiement Stripe test + cycle financier

**Date :** 2026-07-16 · **Nature :** QA runtime. **Aucun code modifié.**
**Détail complet :** [`phase-50-5-payment.md`](./phase-50-5-payment.md)

## 14.1 Résultat

**Le paiement n'a PAS été complété.** Stripe Checkout est une **page hébergée par
Stripe** : sa complétion exige un **navigateur**, impossible en ligne de commande.
Stripe **ne fournit aucune API** pour compléter une Checkout Session.

**Tout ce qui précède l'encaissement est validé. Tout ce qui en dépend reste non
testé.** Aucun `PAID` inventé, aucun payout `PAID`, aucune écriture directe en
base, aucun contournement de Stripe.

## 14.2 Environnement — ✅ testé OK

`sk_test_` ✅ · **0 clé `sk_live`** ✅ · webhook secret présent ✅ · health 200 ✅ ·
**Stripe CLI absente** ⛔ (webhook local impossible).

## 14.3 Objets QA utilisés

| Élément | Valeur |
|---|---|
| Booking | `838fad3a-5e56-4d63-82c6-790031c3b878` |
| Payment | `03d1bcdb-f2b5-4971-ba87-ca096918bd3b` |
| Session Stripe | `cs_test_a16QFd20DqqWC0jpvOBYikhKXoV1732EqOnbCBFCnJ5G96wZNrACXdkYm9` |
| Montant | **25,99 $** = 3 kg × 7 $ (21) + 4,99 fixe · commission 3,15 · payout 17,85 |

## 14.4 Statuts par étape

| Étape | Statut | Résultat |
|---|---|---|
| Réservation + acceptation voyageur | ✅ **testé OK** | 201 → `accepted` |
| Initiation paiement | ✅ **testé OK** | **201**, `requires_action`, `booking.paymentStatus: pending` |
| Session Stripe créée | ✅ **testé OK** | `cs_test_…`, **vérifiée chez Stripe** : `livemode: false`, `payment_status: unpaid`, `amount_total: 2599` = `priceUsd` |
| **Métadonnées Stripe** | ✅ **testé OK** | commission `3.15`, frais fixes `4.99`, payout `17.85` **bien transmis** |
| Secrets exposés | ✅ **aucun** | ni `sk_`, ni `whsec_` |
| Wallets avant paiement | ✅ **testé OK** | `releasedUsd: 0`, `availableUsd: 0` |
| **Complétion du paiement** | ⛔ **NON TESTÉ** | **navigateur requis** — étapes fournies |
| `payment.status = paid` | ⛔ **non testé** | dépend du point ci-dessus |
| `booking.paymentStatus = paid` | ⛔ **non testé** | idem |
| Wallet après paiement | ⛔ **non testé** | idem |
| Payout `PAYABLE/PROCESSING/PAID` | ⛔ **non testé** | exige `PAID` |
| Refund / partial refund | ⛔ **non testé** | exige un paiement encaissé |
| Cycle livraison + release | ⛔ **non testé** | **verrouillé derrière le paiement** |
| Litige financier | ⛔ **non testé** | exige un paiement encaissé |
| Webhook Stripe | ⛔ **non testé** | Stripe CLI absente |
| Emails | ✅ **testé OK** | mode console → `skipped`, **0 email réel** |

## 14.5 Garde-fous financiers — ✅ **tous vérifiés**

Le résultat le plus important : **rien ne fuit avant l'encaissement.**

| Action | Code | Verdict |
|---|---|---|
| `confirm-checkout-session` avant paiement | 201 `paid: false` | **ne marque PAS payé** ✅ |
| `payouts/.../prepare` | **400** | « ...que pour un paiement au statut PAID » ✅ |
| `payments/.../refund` | **400** | « Cette réservation n'est pas payée » ✅ |
| `payments/.../release` | **400** | « ...qu'après livraison confirmée » ✅ |
| `bookings/.../confirm-pickup` | **400** | « ...tant que le paiement n'est pas validé » ✅ |
| `confirm-checkout-session` par un non-payeur | **403** | ✅ |
| Payouts créés | **0** | ✅ |

> **Découverte :** le **paiement verrouille tout le cycle de livraison**
> (`pickup → in_transit → delivered → release`). Impossible de simuler une
> livraison pour déclencher un versement.

## 14.6 Bug trouvé

**BUG-10 — 🟠 `PATCH /payments/:id/mark-paid` inutilisable (400 pour tous, admin
inclus).** `MarkPaymentPaidDto` n'a **aucun décorateur class-validator** ; avec
`target: ES2022` le champ est défini sur l'instance et `forbidNonWhitelisted` le
rejette. Même famille que BUG-01. **Non corrigé** : hors du « strictement
nécessaire », et c'est le chemin de **contournement de Stripe** — décision
explicite requise. Correctif fourni dans
[`phase-50-5-payment.md`](./phase-50-5-payment.md) §8.

## 14.7 Blocages

| # | Blocage | Levée |
|---|---|---|
| 1 | **Complétion Checkout** — page hébergée Stripe | **Navigateur** — 5 min, §4 de `phase-50-5-payment.md` |
| 2 | **Webhook** — Stripe CLI absente | Installer la CLI ou un tunnel |
| 3 | Cycle livraison / payout / refund / litige financier | Dépendent du blocage n°1 |

## 14.8 Données de test créées en 50-5 (à purger)

| Type | Identification | Qté |
|---|---|---|
| Trajet | `dc1253e7-…` Montreal→Paris 30 kg (01/11/2026) | 1 |
| Colis | « QA 50-5 colis paiement » 3 kg | 1 |
| Réservation | `838fad3a-…` (`accepted`) | 1 |
| Paiement | `03d1bcdb-…` (`requires_action`) | 1 |
| Session Stripe test | `cs_test_…` — **expire le 2026-07-17 ~07:48**, aucun encaissement | 1 |

> Aucun payout, aucun remboursement, aucun email réel. La session Stripe expire
> d'elle-même.

## 14.9 Prochaine étape

**Une seule action bloquante : compléter le paiement dans le navigateur**
(carte `4242 4242 4242 4242`, date future, CVC quelconque) — voir
[`phase-50-5-payment.md`](./phase-50-5-payment.md) §4. Le web confirme
**automatiquement** au retour. Ensuite, tout l'aval devient testable.

---

# 15. PHASE 52-1 — Correction DTO financiers / notifications

**Date :** 2026-07-16 · **Nature :** correction ciblée + QA runtime.
**Origine :** [`PHASE 51 — Audit global`] (A-01, A-05, A-06).

> ⚠️ **Cette phase ne valide PAS le cycle financier.** Elle **débloque** trois
> endpoints qui étaient inutilisables. **Le paiement Stripe n'a toujours pas été
> complété dans un navigateur** — `PAID`, wallet après paiement, payout
> `PAYABLE → PROCESSING → PAID`, refunds et litige financier restent **NON
> TESTÉS**. Voir §14 et [`phase-50-5-payment.md`](./phase-50-5-payment.md) §4.

## 15.1 Cause racine (une seule pour les trois)

Trois DTO utilisés en `@Body()` ne portaient **aucun décorateur class-validator**.
Avec `target: ES2022`, TypeScript **définit réellement** les champs sur
l'instance (valeur `undefined`). La `ValidationPipe` globale
(`main.ts` : `whitelist: true, forbidNonWhitelisted: true`) considère toute
propriété **non décorée** comme non whitelistée et la **rejette** — même quand le
client n'envoie rien.

Résultat : **400 systématique, pour tout le monde, y compris admin, même avec un
corps vide.** Même famille que BUG-01 (`role` à l'inscription).

**Contre-preuve dans le même module :** `MarkPayoutFailedDto` **porte** ses
décorateurs → `PATCH /payouts/:id/failed` a toujours fonctionné.

## 15.2 Endpoints corrigés — avant / après (vérifié runtime)

| Endpoint | Avant | Après | Test |
|---|---|---|---|
| `PATCH /payouts/:id/mark-paid` | **400** `property providerTransferId should not exist` | **404** « Versement introuvable » | UUID inexistant, admin, corps `{}` |
| `PATCH /payments/:id/mark-paid` | **400** `property providerPaymentIntentId should not exist` | **404** « Transaction de paiement introuvable » | idem |
| `POST /notifications` | **400** `property title should not exist` (×6 champs) | **400 propre par champ** puis **404** « Utilisateur cible introuvable » sur payload valide | corps `{}` puis payload valide |

**Le 404 est le résultat attendu et souhaitable** : la validation DTO passe, le
service prend le relais et refuse **sans muter** quoi que ce soit.

## 15.3 Fichiers modifiés (3 DTO uniquement)

- `apps/backend/api/src/modules/payouts/dto/mark-payout-paid.dto.ts`
- `apps/backend/api/src/modules/payments/dto/mark-payment-paid.dto.ts`
- `apps/backend/api/src/modules/notifications/dto/create-notification.dto.ts`

**Aucun service, aucun contrôleur, aucune règle métier modifiés.**

## 15.4 Règles métier — inchangées et documentées

**`PATCH /payouts/:id/mark-paid`** (`payouts.service.ts:166-214`) :
1. **admin uniquement** (`validateAdmin` → 403) ;
2. déjà `PAID` → renvoyé tel quel (idempotent) ;
3. statut ≠ `PENDING` → **400** « Un versement doit d'abord être mis en
   traitement avant d'être marqué payé » — la machine à états
   `PAYABLE → PENDING(processing) → PAID` est **préservée** ;
4. **référence de virement obligatoire** : `dto.providerTransferId` **ou** la
   valeur déjà stockée ; sinon **400**. → le champ DTO **reste optionnel**, la
   règle est portée par le service (**non déplacée, non modifiée**) ;
5. écrit `transferMode: 'manual_external'` — aucun transfert Stripe automatique.

**`PATCH /payments/:id/mark-paid`** (`payments.service.ts:322+`) :
1. **admin uniquement** (403) ; 2. idempotent si déjà `PAID` ;
3. refus si `CANCELLED`/`FAILED`/`REFUNDED` ;
4. écrit `simulation: true, mode: 'manual_test'` — **constatation manuelle hors
   Stripe**, à ne jamais utiliser pour valider un encaissement réel ;
5. `confirm-checkout-session` **inchangé** (chemin Stripe réel).

**`POST /notifications`** (`notifications.service.ts:29`) :
1. **admin uniquement** (403) ; 2. `validateCreateDto` conservé (titre ≥ 3,
   message ≥ 5) — les décorateurs **reprennent ces règles à l'identique** ;
3. `userId` inexistant → **404** ; 4. défauts `type: system`, `channel: in_app`,
   `status: unread` inchangés.

> Les **9 services internes** (bookings, payments, payouts, kyc, disputes,
> support, messaging, reviews, notifications) appellent `createForUser()`
> **directement**, sans ValidationPipe : ils ne sont **pas** affectés. Leur
> protection reste `validateCreateDto`, conservée.

## 15.5 Tests runtime exécutés

**Sécurité — préservée :**

```
payouts/mark-paid    non-admin -> 403
payments/mark-paid   non-admin (vrai paiement) -> 403  "Seul un administrateur peut..."
notifications POST   non-admin -> 403
notifications POST   sans token -> 401
```

**Validation — propre et stricte :**

```
userId non-UUID        -> 400  "userId must be a UUID"
type invalide          -> 400  "type must be one of: booking, payment, payout, dispute, kyc, review, system"
champ inconnu (status) -> 400  "property status should not exist"   <- whitelist TOUJOURS strict
```

**Aucune mutation :** le paiement QA `03d1bcdb-…` était en `requires_action`
**avant** et **après** la tentative non-admin — vérifié en base.

## 15.6 Ce qui est corrigé / ce qui ne l'est pas

| ✅ Corrigé | ⛔ Toujours NON validé |
|---|---|
| Les 3 endpoints passent la validation | **Paiement Stripe complété** (navigateur requis) |
| Admin-only préservé (403) | `payment.status = paid` |
| Règles métier intactes | `booking.paymentStatus = paid` |
| Whitelist toujours strict | Wallet **après** paiement |
| Build backend `EXIT=0` | Payout `PAYABLE → PROCESSING → PAID` **de bout en bout** |
| | `refund_sender` / `partial_refund` |
| | Litige financier |
| | Webhook Stripe |

> **`mark-payout-paid` est débloqué, mais le cycle payout n'a PAS été exercé** :
> il exige un paiement encaissé, donc l'étape navigateur. **Aucun payout n'a été
> créé ni marqué payé pendant cette phase.**

## 15.7 DTO suspects restants (non corrigés — hors périmètre)

| Fichier | Constat | Risque |
|---|---|---|
| `modules/admin/dto/admin-dashboard-response.dto.ts` | 60 propriétés, 0 décorateur | **Aucun** — DTO de **réponse**, jamais utilisé en `@Body()` (vérifié) |

**Problème inverse — 5 endpoints sans AUCUNE validation.** Leur corps est typé
par un **`type` TypeScript** (pas une classe) : la ValidationPipe **ne valide
rien du tout**.

| Endpoint | Type |
|---|---|
| `POST /ai/moderation-test` | `ModerationTestBody` |
| `POST /ai/support-chat` | `SupportChatBody` |
| `PATCH /bookings/:id/confirm-pickup` · `/confirm-delivery` | `ConfirmBookingCodeBody` |
| `POST /payments/create-checkout-session` | `CreateCheckoutSessionBody` |
| `POST /payments/confirm-checkout-session` | `ConfirmCheckoutSessionBody` |

**Prouvé :** `confirm-checkout-session` avec un champ `champ_bidon` → **accepté**
(aucun 400), la requête atteint Stripe. Les services valident manuellement
(« sessionId est obligatoire »), donc **pas de faille connue**, mais l'entrée est
**non bornée** et incohérente avec le reste de l'API. **À arbitrer.**

> Observation annexe : l'erreur Stripe brute est renvoyée au client
> (`"No such checkout.session: cs_test_inexistant_qa"`). Aucun secret exposé,
> mais un message interne fuit.

## 15.8 Prochaine étape

**Inchangée : compléter le paiement test dans un navigateur** — c'est **la seule
action** qui débloque le reste. Le maillon final (`mark-payout-paid`) est
désormais **prêt à être exercé**.

> ✅ **Fait en PHASE 52-2 — voir §16.**

---

# 16. PHASE 52-2 — Cycle financier complet VALIDÉ

**Date :** 2026-07-17 · **Nature :** QA runtime. **Aucun code modifié.**
**Détail complet :** [`phase-52-2-financial-cycle.md`](./phase-52-2-financial-cycle.md)

## 16.1 Résultat

**Le cycle financier complet est validé de bout en bout**, avec un **vrai paiement
Stripe en mode test** complété dans un navigateur par l'utilisateur.

**Preuve décisive :** `metadata.simulation = false` + `providerPaymentIntentId =
pi_3Tu5z8Iv3VRB9wTB4AnogNYr` + confirmation directe de Stripe
(`payment_status: paid`, `livemode: false`, `amount_total: 2599`).

> **Aucun `PAID` inventé, aucune écriture directe en base, aucun contournement de
> Stripe, aucun paiement live, aucun email réel.**

## 16.2 Chaîne validée

```
accepted → [Stripe Checkout navigateur, carte 4242] → confirm-checkout-session
→ payment.status = paid → booking.paymentStatus = paid
→ confirm-pickup (387596) → in_transit → confirm-delivery (954939)
→ release (admin) → payout PAYABLE (créé automatiquement)
→ PROCESSING → PAID (réf. TEST_TRANSFER_PHASE_52_2_20260717)
```

| Élément | Valeur finale |
|---|---|
| bookingId | `838fad3a-…` → `delivered` / `released` |
| paymentId | `03d1bcdb-…` → **`released`**, `simulation: false` |
| payoutId | `713d818b-…` → **`paid`**, 17,85 $ |

## 16.3 Statuts testés

| Étape | Testé |
|---|---|
| Paiement Stripe navigateur | ✅ **oui** |
| `payment.status = paid` | ✅ oui |
| `booking.paymentStatus = paid` | ✅ oui |
| Wallet après paiement | ✅ oui |
| `confirm-pickup` / `confirm-delivery` | ✅ oui (+ mauvais code refusé) |
| Release | ✅ oui |
| Payout `PAYABLE` | ✅ oui |
| Payout `PROCESSING` | ✅ oui |
| Payout `PAID` | ✅ oui |
| **Refund / partial refund** | ⛔ **non** — exige une réservation payée **séparée** |
| **Litige financier** | ⛔ **non** — idem |
| **Webhook** | ⛔ **non** — Stripe CLI absente |

## 16.4 ⚠️ Nature du payout

`transferMode: manual_external` — « Versement exécuté hors plateforme puis
constaté ici. **Aucun transfert Stripe Connect automatique.** »
**Aucun argent n'a réellement été envoyé au voyageur.** Le virement Stripe Connect
réel **n'existe pas** : c'est une décision produit, pas un bug.

## 16.5 Bug trouvé — BUG-11

**Le wallet ignore totalement les payouts.** Après un payout `paid`, le voyageur
voit toujours `availableUsd: 17.85`. `getMyWallet` n'agrège que les
`payment_transactions` (`availableUsd = releasedUsd`, ligne ~477) et
**n'interroge jamais** `payout_transactions`.
**Risque : double versement.** Non corrigé — modifie une règle métier du wallet →
**décision produit requise**. Détail : `phase-52-2-financial-cycle.md` §9.

## 16.6 Garde-fous — tous vérifiés ✅

`release` avant livraison → 400 · mauvais code → 400 · `mark-paid` sans PROCESSING
→ 400 · `mark-paid` sans référence → 400 · non-admin → 403 · refund après payout →
400 · double payout → 400 · double release → **idempotent, aucun doublon**.

## 16.7 Données QA à purger

Paiement `03d1bcdb` (**vrai Stripe test**, `released`) · payout `713d818b`
(`paid`, référence **fictive**) · réservation `838fad3a` (`delivered`) ·
notifications · **compte admin QA**.

> ✅ **BUG-11 corrigé en PHASE 52-3 — voir §17.**

---

# 17. PHASE 52-3 — Correction BUG-11 (wallet / payouts)

**Date :** 2026-07-17 · **Nature :** correction ciblée + QA runtime **en lecture seule**.

> **Aucune mutation financière.** Aucun paiement, aucun payout créé, aucun statut
> modifié, aucune écriture directe en base. La correction a été validée sur la
> donnée **déjà existante** de 52-2.

## 17.1 Cause racine

`PaymentsService.getMyWallet` n'agrégeait que les `payment_transactions` et
posait `availableUsd = releasedUsd` (égalité stricte, ancienne ligne 477). Il
**n'interrogeait jamais** `payout_transactions`. Un montant déjà versé restait
donc affiché comme encore à verser, **indéfiniment**.

**Risque :** double versement (un admin se fiant au wallet paie deux fois) et
lecture comptable fausse.

## 17.2 Formules

**Avant :**

```ts
availableUsd = releasedUsd          // ignore totalement les payouts
```

**Après :**

```ts
availableUsd = Math.max(releasedUsd − paidOutUsd − payoutProcessingUsd, 0)
```

`Math.max(..., 0)` protège d'un écart de données : on n'affiche jamais une dette
au voyageur.

## 17.3 Sémantique des statuts de payout (arbitrage retenu)

| Statut | Signification | Déduit de `availableUsd` ? |
|---|---|---|
| `PAYABLE` | dû, aucun traitement engagé | **Non** — encore à verser |
| `PENDING` | virement **en cours de traitement** | **Oui** |
| `PAID` | virement **constaté** | **Oui** |
| `FAILED` | versement **échoué** → somme toujours due | **Non** |
| `CANCELLED` | versement annulé → somme toujours due | **Non** |

> `FAILED` / `CANCELLED` ne sont **pas** comptés comme payés : l'argent reste dû
> au voyageur, il doit donc redevenir disponible.

## 17.4 Champs du wallet

**Conservés à l'identique** (aucune rupture front) : `totalTransactions`,
`totalGrossUsd`, `pendingUsd`, `releasedUsd`, `refundedUsd`, `inactiveUsd`.

**`releasedUsd` n'est PAS supprimé** — il devient explicitement un **total
historique brut** (« tout ce qui a été libéré depuis toujours »).

**Ajoutés :**

| Champ | Sens |
|---|---|
| `paidOutUsd` | total des payouts `paid` |
| `payoutProcessingUsd` | total des payouts `pending` (en traitement) |
| `payoutPayableUsd` | total des payouts `payable` (à traiter) |

**`availableUsd` change de sens** : ce n'est plus « total libéré » mais
**« montant net encore à verser »**.

## 17.5 Résultat runtime — donnée QA de 52-2 (lecture seule)

| Champ | Avant | Après |
|---|---|---|
| `releasedUsd` | 17.85 | **17.85** (inchangé, historique) |
| **`availableUsd`** | **17.85** ⚠️ | **0** ✅ |
| `paidOutUsd` | *absent* | **17.85** |
| `payoutProcessingUsd` | *absent* | **0** |
| `payoutPayableUsd` | *absent* | **0** |
| `pendingUsd` | 0 | 0 |
| `inactiveUsd` | 11.9 | 11.9 |
| `totalGrossUsd` | 44.98 | 44.98 |
| `totalTransactions` | 2 | 2 |

**Cohérence vérifiée :** `17.85 − 17.85 − 0 = 0 == availableUsd` ✅ ·
**aucune valeur négative** ✅

**Cloisonnement prouvé :** `paidOutUsd = 17.85` et **non 36.55** — les 2 payouts
historiques d'un **autre voyageur** ne sont pas comptés. Le filtre `travelerId`
fonctionne.

**Wallet sender** (non-voyageur) : tous les champs à **0**, y compris les
nouveaux. Aucune régression.

## 17.6 Non-régression vérifiée

| Contrôle | Résultat |
|---|---|
| `GET /payouts` traveler | 200 — 1 payout (le sien) |
| `GET /payouts` admin | 200 — 3 payouts |
| `GET /payouts` sender | 200 — `[]` |
| `GET /payments` admin · `GET /admin/stats` | 200 |
| Données en base | **inchangées** : 3 payouts, payout `paid`, payment `released` |
| Build backend | **`EXIT=0`** |

## 17.7 Page web `/wallet` — non modifiée (volontairement)

La page affiche `availableUsd` sous le libellé **« Montant libérable » /
« Releasable amount »**, avec le texte *« Le versement sera traité par l'équipe
ColiGo : il ne vous a pas encore été transféré. »*

**Ce libellé était déjà honnête** — c'est le **chiffre** qui était faux. La
correction backend le rend **exact** : après versement, la page affiche
« Montant libérable : 0 », ce qui est correct. La page lit
`data.summary?.availableUsd ?? 0` : les nouveaux champs sont **additifs** et ne
cassent rien. `/wallet` répond **200**.

➡️ **Aucune modification web nécessaire.** Aucun texte, aucun design touché.

## 17.8 À confirmer (non vérifiable sans mutation)

| Point | Raison |
|---|---|
| `payoutProcessingUsd` réduit bien `availableUsd` | **Aucun payout `pending` n'existe** en base. En créer un exigerait un **nouveau paiement Stripe** — interdit par cette phase. Branche **identique** à celle de `PAID` (simple somme par statut), mais **non exercée au runtime** |
| `payoutPayableUsd` | Idem — aucun payout `payable` en base (celui de 52-2 est passé `paid`) |
| `FAILED` / `CANCELLED` non déduits | Idem — aucun payout dans ces statuts |

> Seule la branche **`PAID` est prouvée au runtime**. Les autres relèvent du même
> `reduce` et sont **cohérentes par lecture de code**, mais je ne les marque
> **pas** « testé OK ». À exercer lors du prochain cycle de paiement complet.

## 17.9 Impact

**Mobile :** `availableUsd` devient **fiable** — il peut enfin être présenté comme
« montant à recevoir ». `releasedUsd` reste un cumul historique à ne **pas**
afficher comme solde. Les nouveaux champs permettent un écran wallet honnête
(à verser / en traitement / déjà versé).

**Admin :** plus de risque de double versement par lecture du wallet. L'admin
garde `GET /payouts` comme source détaillée.

## 17.10 Fichier modifié

`apps/backend/api/src/modules/payments/payments.service.ts` — **`getMyWallet`
uniquement**. Aucune modification de `release`, `mark-paid`, `prepare`, des règles
Stripe, de commission ou de réservation. `payoutsRepository` était **déjà injecté**
dans le service : aucun changement de module.

---

# 18. PHASE 52-4 — Remboursements et litiges financiers

**Date :** 2026-07-17 · **Nature :** QA runtime avec **3 vrais paiements Stripe
test**. **Aucun code modifié.**
**Détail complet :** [`phase-52-4-refunds-disputes.md`](./phase-52-4-refunds-disputes.md)

## 18.1 Résultat

**Tous les scénarios financiers demandés sont validés**, avec de vrais
remboursements Stripe en mode test.

| Scénario | Testé |
|---|---|
| Refund complet | ✅ **oui** — `re_3Tu6fY…` succeeded, 2599 USD |
| Partial refund | ✅ **oui** — `re_3Tu6hs…J5sNR4a` succeeded, 1000 cents |
| Litige → `partial_refund` | ✅ **oui** |
| Litige → `refund_sender` | ✅ **oui** — reliquat exact 1599 cents |
| Litige → `release_traveler_payment` | ✅ **oui** — payout `payable` créé |
| Litige → `close_no_action` | ✅ oui |
| Webhook Stripe | ⛔ **non** — Stripe CLI absente |

## 18.2 Objets QA

3 réservations sur un trajet dédié `563053d8` (la réservation 52-2 **n'a pas été
touchée**) : **A** `8196ce8b` (refund complet) · **B** `30eda555` (partiel puis
refund_sender) · **C** `991b46a8` (litige → release). Chacune 25,99 $, commission
3,15, payout 17,85. Les 3 payées avec **`simulation: false`**.

## 18.3 Points forts confirmés

- **Aucun sur-remboursement** : après un partiel de 10 $, `refund_sender`
  rembourse **exactement le reliquat (15,99)**. Total Stripe = **2599 cents =
  montant payé**.
- **Capacité du trajet restaurée** à chaque refund (21→24, puis 24→27).
- **Aucun payout** créé sur une réservation remboursée.
- Emails **`skipped`**, aucun envoi réel.

## 18.4 Wallet — formule 52-3 validée en conditions réelles

`availableUsd = releasedUsd − paidOutUsd − payoutProcessingUsd` — **cohérente à
chaque étape**, **jamais négative**, et **aucun montant remboursé ne devient
disponible**.

> ✅ **Les deux branches « à confirmer » de 52-3 sont maintenant prouvées** :
> `payoutPayableUsd` (payout de C créé `payable` → 17,85) et
> `payoutProcessingUsd` (`PAYABLE → PROCESSING` a fait passer `availableUsd` de
> 17,85 → **0**). Restent non exercées : `FAILED` / `CANCELLED`.

## 18.5 🟠 BUG-12 — Le partial refund n'ajuste pas la part du voyageur

Le remboursement partiel n'écrit que `metadata.partialRefunds[]` : il ne modifie
**ni `amountUsd` ni `travelerPayoutUsd`**. Après un partiel de 10 sur 25,99, le
wallet compte **toujours 17,85** dû au voyageur alors que ColiGo ne détient plus
que 15,99 → **déficit potentiel de 1,86** si la réservation est ensuite livrée et
libérée.

**Honnêteté :** le déficit **n'a pas été matérialisé** (B a été entièrement
remboursée ensuite). Risque établi par lecture de code + observation du wallet.
**Non corrigé** : impose de trancher la répartition du remboursement entre
commission et payout → **décision produit**.

## 18.6 ⚠️ Contrainte de séquence (non documentée jusqu'ici)

**Une réservation `disputed` bloque `confirm-pickup`.** Le chemin
litige → `release_traveler_payment` exige donc que la **livraison soit confirmée
AVANT** l'ouverture du litige. Un litige ouvert trop tôt **fige la réservation**
jusqu'à résolution (`close_no_action` la débloque). Ce n'est **pas un bug**, mais
c'est contre-intuitif et impactant pour l'UX mobile.

Séquence viable : `paid → pickup → in_transit → delivered → litige → release`

## 18.7 Données QA à purger

Trajet `563053d8` · bookings `8196ce8b` (refunded), `30eda555` (refunded),
`991b46a8` (released) · 3 paiements Stripe test · 4 litiges ·
⚠️ **payout `90675e4b` laissé en `pending`** (non passé `paid` pour ne pas créer
une référence de virement fictive) · **compte admin QA**.

---

# 19. PHASE 53 — Nettoyage pré-production + décisions produit

**Date :** 2026-07-18 · **Nature :** audit, inventaire, préparation.
**Aucune suppression réelle, aucun code métier modifié, aucun paiement.**
**Détail complet :** [`phase-53-preproduction-cleanup.md`](./phase-53-preproduction-cleanup.md)
· **Checklist :** [`../deployment/preproduction-checklist.md`](../deployment/preproduction-checklist.md)

## 19.1 État pré-production

**Validé :** paiement Stripe test réel · payout complet (mais `manual_external`) ·
refund/partial/litiges · BUG-11 corrigé · garde-fous financiers.

**Bloquant production :** webhook Stripe non testé · suppression de compte absente
· reset MDP absent · vérif email absente · **i18n incohérent (PHASE 54)** · compte
admin QA en base · `success_url` en dur `localhost`.

**Important non bloquant :** BUG-12 (partial refund) · refresh token absent ·
5 endpoints à corps non validé.

## 19.2 Données QA — dry-run (rien supprimé)

3 lots distincts : **A** = QA `@coligo.test` (9 comptes, **purgeable**) · **B** =
ancien test `@test.com` juin (hors périmètre) · **C** = comptes réels dont
**`cosgbet@gmail.com` (votre admin)** — **jamais purger**.

Lié aux 9 comptes QA : 6 bookings · 9 parcels · 4 trips · 1 KYC (3 fichiers
disque) · 5 payments · 2 payouts · 5 disputes · 74 notifications · 67 emails
(tous `skipped`). **Plan de purge SQL fourni** dans
`phase-53-preproduction-cleanup.md` §2.6 — **à exécuter par le fondateur après
sauvegarde**, base locale uniquement.

## 19.3 Décisions produit (détail en §3 du doc dédié)

D-A BUG-12 répartition · D-B payout réel · D-C paiement mobile · D-D webhook ·
D-E refresh token · D-F compte (reset/vérif/suppression) · D-G i18n.

## 19.4 PHASE 54 préparée

i18n globale : catégories/statuts/priorités/types centralisés, 9 pages sans
`useLanguage`, backend en codes (pas en phrases FR), tables de traduction
dupliquées à unifier. Périmètre verrouillé en §4 du doc dédié. **Non exécuté.**

## 19.5 Séquence

PHASE 54 (i18n) → 55 (compte & sécurité) → 56 (webhook & paiement mobile) →
57 (BUG-12) → purge QA → Flutter.

---

# 20. PHASE 54 — Correction i18n globale (labels métier centralisés)

**Date :** 2026-07-18 · **Périmètre :** `apps/web/src` uniquement. **Backend non
modifié.** · **Build web : ✅ exit 0.**
**Détail complet :** [`phase-54-i18n.md`](./phase-54-i18n.md)

## 20.1 Bug corrigé

« Clothing » s'affichait dans une page française : `/parcels/new` utilisait un
tableau brut **mixte FR/EN** où la chaîne servait à la fois de `value` API et de
libellé. Chaque page avait en plus **sa propre table de traduction dupliquée**.

## 20.2 Solution : source unique

**`apps/web/src/lib/business-labels.ts`** — le code d'enum n'est **jamais** affiché
brut ; on passe par `get…Label(value, language)`. Couvre catégories colis,
statuts (colis/trajet/réservation/paiement/payout/KYC/litige), décisions litige,
priorités/statuts/catégories support, types notification, rôles. Alias
historiques mappés + fallback lisible.

## 20.3 Pages corrigées

`/parcels/new`, `/parcels/[id]/edit` (select catégorie : valeurs canoniques +
libellé localisé, bug résolu) · `/parcels`, `/bookings`, `/senders` (tables
locales supprimées → central) · `/matching` (n'affiche plus `matchReasons` FR du
serveur : reconstruit à partir de l'objet `reasons` = codes, bilingue).
**−158 lignes** de duplication.

## 20.4 Backend — non modifié (documenté)

Les 456 chaînes FR en dur des services subsistent. **`matchReasons` neutralisé
côté web.** Restent FR côté serveur : `title`/`message` des notifications et
messages litige/support (le **type** est traduit, pas le corps). Recommandation :
codes structurés backend en phase dédiée.

## 20.5 Limites

Admin **FR-only** assumé (aucune infra i18n). `/dashboard`, `/explore`,
`/profile` FR-only (pas de valeur métier brute). Pages légales FR-only (relecture
juridique requise). **Bascule visuelle FR↔EN à confirmer en navigateur** (selects
rendus côté client).

## 20.6 Vérifications

Build web exit 0 (×3) · plus aucun tableau de catégories dupliqué · rustines
supprimées · aucun affichage brut de statut en JSX · pages 200.

---

# 21. PHASE 55 — Compte & sécurité

**Date :** 2026-07-18 · **Backend + web.** Builds ✅ exit 0. **Aucune dépendance
ajoutée.** · **Détail complet :** [`phase-55-account-security.md`](./phase-55-account-security.md)

## 21.1 Livré

Refresh token réel (rotation, hashé bcrypt), logout serveur, logout-all, mot de
passe oublié / reset, vérification email « soft », **suppression de compte**
(soft delete + anonymisation, données financières conservées).

**8 endpoints ajoutés** : `/auth/refresh`, `/auth/logout`, `/auth/logout-all`,
`/auth/forgot-password`, `/auth/reset-password`, `/auth/verify-email`,
`/auth/resend-verification-email`, `DELETE /users/me`. `register`/`login`
**rétrocompatibles** (ajoutent `refreshToken`).

## 21.2 Tests runtime (tous ✅)

register/login → refreshToken · rotation (ancien → 401) · logout (refresh → 401) ·
token invalide → 401 · forgot générique (anti-énumération) · reset (ancien mdp
401, réutilisation 400) · verify-email (usage unique) · delete (401/400/403 puis
anonymisation, login/refresh/access → 401) · **données financières inchangées**
(29 bookings, 17 payments, 4 payouts, 10 disputes) · tokens **bcrypt**, jamais en
clair · emails **skipped**.

## 21.3 Bugs corrigés en cours

`/auth/refresh` token non-UUID → 500 corrigé en 401 · révocation `revokedAt`
inopérante corrigée · `ipAddress` type Postgres.

## 21.4 Limites

Access token JWT reste 7 j (stateless) : `logout` révoque le refresh, pas
l'access token en cours (sauf suppression de compte, rejetée par le guard).
Vérif email en mode **soft** (login non bloqué). Durcissement = décision D-E.

## 21.5 Note QA

Admin QA supprimé par erreur pendant un test de la protection dernier-admin,
**immédiatement restauré** (login 201). Aucune donnée financière touchée.

---

# 22. PHASE 56 — Webhook Stripe + paiement mobile

**Date :** 2026-07-18 · Backend + web + `.env.example`. Builds ✅ exit 0.
**`.env` réel intact.** · **Détail :** [`phase-56-stripe-webhook-mobile-payment.md`](./phase-56-stripe-webhook-mobile-payment.md)

## 22.1 Livré

Webhook élargi (`checkout.session.completed` + `async_payment_succeeded` +
`async_payment_failed` + `payment_intent.payment_failed`, idempotent, non
destructif) · **URLs de retour configurables et platform-aware** (`platform:
web|mobile` sur `initiate`/`create-checkout-session`) · deep link mobile
`coligo://payment/success` · pages web `/payments/success` et `/payments/cancel`.

## 22.2 Découverte

**Stripe accepte le schéma custom `coligo://`** en `success_url` (test direct,
`livemode: false`) → deep link mobile viable **sans** universal link intermédiaire.

## 22.3 Tests runtime (✅)

Webhook sans signature → **400** · signature invalide → **400** · secret **non
exposé** · `initiate` web → URL `/bookings` (rétrocompat) · `initiate` mobile →
`coligo://payment/success` · `confirm-checkout-session` fallback intact · pages
200.

## 22.4 ⛔ Non testé runtime

**Le traitement du webhook signé de bout en bout N'A PAS été testé — Stripe CLI
absente.** Aucune signature falsifiée. Commandes `stripe listen` fournies dans le
doc dédié §5. **Statut : implémenté + garde-fous vérifiés, webhook non validé
runtime.**

## 22.5 Stratégie mobile recommandée

**Option A — Checkout WebView + deep link** (backend prêt, webhook sécurise,
schéma accepté). Option B (PaymentSheet natif) en itération 2. Aucun Flutter écrit.

## 22.6 Note QA

1 réservation QA créée (`74b436e4`, `requires_action`) pour tester les URLs — à
purger. 0 faux paid, 0 email réel, `sk_test_` uniquement.

---

# 23. PHASE 57 — BUG-12 partial refund / part voyageur (VALIDÉ RUNTIME)

**Date :** 2026-07-18 · Correctif commit `5f436e6` · **validation runtime réelle**
(vrai paiement + vrai remboursement Stripe test). **Détail :**
[`phase-57-bug12-partial-refund-payout.md`](./phase-57-bug12-partial-refund-payout.md)

## 23.1 Correction

Le partial refund réduit désormais la part voyageur sur **les deux champs**
(`payment.travelerPayoutUsd` **et** `booking.travelerPayoutUsd`) :
`new = max(old − refund, 0)`. Validation cumulative du plafond ajoutée. Refund
complet et commission inchangés.

## 23.2 Validation runtime (✅)

Réservation `e800120d`, paiement `54e038e0` (vrai Stripe, `simulation: false`,
`pi_3TuVey…`), 25,99 $, payout initial 17,85.

| Étape | Résultat |
|---|---|
| Partial refund 10 $ | refund Stripe `re_3TuVey…` **succeeded** |
| `payment.travelerPayoutUsd` | 17,85 → **7,85** ✅ |
| `booking.travelerPayoutUsd` | 17,85 → **7,85** ✅ |
| `metadata.partialRefundedTotalUsd` / `travelerPayoutAfterRefundUsd` | 10 / 7,85 ✅ |
| Wallet `pendingUsd` | 17,85 → **7,85** ✅ |
| Payout au partial refund | **0** ✅ |
| **Release → payout créé** | **7,85** (et non 17,85) → **aucun déficit** ✅ |

## 23.3 Non-régression

Full refund / partial refund après release → **400** · **BUG-11** formule wallet
cohérente (`43,55 − 17,85 − 17,85 = 7,85`) sans valeur négative · aucune donnée
supprimée · 0 email réel. `refund_sender` après partiel / double partiel :
déjà validés 52-4 + validation cumulative ajoutée (non re-exécutés ici).

## 23.4 Statut

✅ **BUG-12 corrigé et validé runtime.** Données QA à purger : `e800120d`
(released, payout `d2f9b92d` payable 7,85), paiement `54e038e0`, refund
`re_3TuVey…`, litiges QA 57.

---

# 24. PHASE 58 — Webhook Stripe validé runtime (Stripe CLI)

**Date :** 2026-07-18 · Stripe CLI v1.42.14 · **Détail :**
[`phase-58-stripe-webhook-runtime.md`](./phase-58-stripe-webhook-runtime.md)

## 24.1 Résultat — ✅ WEBHOOK VALIDÉ RUNTIME

Test isolé (initiation `platform: mobile` → retour `coligo://` non suivi par
Chrome → **seul le webhook confirme**) :

| Vérification | Résultat |
|---|---|
| Paiement ColiGo marqué `paid` **par le webhook seul** | ✅ **OUI** |
| `confirmedBy` | **`stripe_webhook`** · `simulation: false` · PI `pi_3TuWO5…` |
| Signature vérifiée sur events signés réels | ✅ (sinon 400) |
| Sans signature / signature invalide | **400** · secret non exposé |
| Idempotence (confirm fallback, pas de double paid/payout/notif) | ✅ |
| Non-régression (pas de release/payout au paiement, BUG-12 intact) | ✅ |

Objets QA : réservation `15540001`, paiement `d229c38b` (18,99 $), PI
`pi_3TuWO5Iv3VRB9wTB1vYg7gyB`.

## 24.2 Correctif de robustesse

`checkout.session.completed` **sans référence ColiGo** renvoyait **400** (Stripe
retenterait indéfiniment). Corrigé → **200 `ignored`**
(`payments.service.ts`, `handleCheckoutSessionCompleted`). Vérifié : `stripe
trigger` → 201.

## 24.3 Secret & environnement

`STRIPE_WEBHOOK_SECRET` temporaire (`whsec_…` de `stripe listen`) en **variable de
session uniquement**, **jamais dans `.env`**. Après test, `stripe listen` arrêté
et backend redémarré avec le **secret `.env` réel**.

## 24.4 Statut

✅ **PHASE 58 validée.** 1 fichier code modifié (`payments.service.ts`). 0 email
réel, 0 `mark-paid`, 0 simulation. Données QA à purger : `15540001` / `d229c38b`.

---

# 25. PHASE 59 — Purge des données QA avant staging

**Date :** 2026-07-18 · **Détail :**
[`phase-59-qa-purge.md`](./phase-59-qa-purge.md) · **Base locale/dev uniquement.**

## 25.1 Méthode (sécurisée)

Dry-run inventaire → **backup obligatoire** (`pg_dump`) → confirmation fondateur →
vérification FK (admin QA agissait uniquement sur données QA) → **purge en une
transaction `ON_ERROR_STOP`** (ordre enfants → parents). **Aucun appel Stripe
live.**

Critère QA : email `@coligo.test` ou `deleted+…@coligo.invalid` (comptes/données
documentés phases 50-58). Paiements QA tous `livemode: false`.

## 25.2 Supprimé (transaction committée)

**17 users QA** + dépendances : refresh_tokens 32, reset 2, verif 8,
notifications 102, support (msg 5 / tickets 3), messages 2, disputes 7, payouts 3,
payments 8, bookings 9, parcels 12, trips 7, kyc (files 3 / verif 1), audit_logs
26, email_logs 105. Fichiers KYC disque QA (`storage/kyc/47d7ff63-…`, 3 fichiers)
effacés.

## 25.3 Vérifications post-purge (✅)

| Vérification | Résultat |
|---|---|
| `@coligo.test` restants | **0** ✅ |
| Admin réel restant | `cosgbet@gmail.com` ✅ |
| IDs financiers QA (`54e038e0`, `d229c38b`, `d2f9b92d`) | 0 occurrence ✅ |
| Comptes conservés | 7 `@test.com` (juin, hors périmètre) + 3 réels ✅ |
| API health / register / auth 401 | 200 / 201 / 401 ✅ |
| Builds backend / web / admin | ✅ / ✅ / ✅ |

## 25.4 Statut

✅ **PHASE 59 validée.** 0 fichier code modifié (purge = base + fichiers
gitignorés). Backup disponible :
`backups/qa-purge/coligo_before_qa_purge_20260718_075956.sql`. Comptes réels et
données non-QA intacts. Base prête pour staging / Flutter.

---

# 26. PHASE 60 — Préparation staging / audit final avant Flutter

**Date :** 2026-07-18 · **Détail :**
[`../deployment/staging-readiness.md`](../deployment/staging-readiness.md).
Audit staging + 3 petites corrections config/sécurité. **Pas de déploiement, pas
de Flutter, pas de live.**

## 26.1 Corrections appliquées (petites, sûres)

| Fichier | Correction |
|---|---|
| `apps/backend/api/src/main.ts` | CORS strict : `CORS_ORIGINS` **obligatoire** aussi en `staging`/`preproduction` (avant : production seule) |
| `apps/backend/api/src/main.ts` | Swagger `/api/docs` **désactivé en production** sauf `SWAGGER_ENABLED=true` |
| `apps/admin/src/components/AdminLayout.tsx` | Badge « Serveur API » dérivé de `NEXT_PUBLIC_API_URL` (au lieu de `localhost:4000` en dur) |
| `.env.staging.example` | **créé** (variables réelles, exemples safe, aucun secret) |

## 26.2 Audit (sans régression paiement)

| Point | Résultat |
|---|---|
| CORS configurable + strict staging | ✅ |
| Helmet / Throttler (100/60s) / raw body Stripe / validation whitelist | ✅ intacts |
| Webhook Stripe / release / payout / refund / BUG-11/12 | ✅ **non touchés** |
| `synchronize:true` en staging, migrations absentes | ⚠️ documenté (risque prod) |
| Stockage KYC `local` éphémère, e-mails `console` | ⚠️ documentés |
| Vars déclarées non lues (`JWT_REFRESH_SECRET`, `PUBLIC_ADMIN_APP_URL`, `STRIPE_CONNECT_CLIENT_ID`, `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN`) | ⚠️ documentées |
| Aucun `sk_live` | ✅ |
| Builds backend / web / admin | ✅ / ✅ / ✅ |
| API health (dev) | ✅ 200 (dev inchangé par le CORS strict) |

## 26.3 Statut

✅ **PHASE 60 validée.** Staging préparé, bloc paiement intact, builds verts.
Checklist de mise en staging : `staging-readiness.md` §10.

---

# 27. PHASE 61 — Validation DTO des endpoints sans corps validé

**Date :** 2026-07-18 · **Détail :**
[`phase-61-dto-validation.md`](./phase-61-dto-validation.md).
7 endpoints migrés de `type` TS vers des DTO class-validator. **Aucune logique
métier changée.**

## 27.1 Endpoints corrigés

`/ai/moderation-test`, `/ai/support-chat`, `/bookings/:id/confirm-pickup`,
`/bookings/:id/confirm-delivery`, `/payments/bookings/:bookingId/initiate`,
`/payments/create-checkout-session`, `/payments/confirm-checkout-session`.
(La checklist annonçait « 5 » ; le compte réel est **7** — tous corrigés.)

## 27.2 Tests runtime (compte jetable, supprimé après → base = 10 comptes)

| Cas | Résultat |
|---|---|
| Champ superflu (tous endpoints) | **400 « property … should not exist »** ✅ |
| `create-checkout-session {bookingId:123 / "x"}` | **400 « must be a UUID »** ✅ (était **500**) |
| `create-checkout-session {}` / `{bookingId:""}` | **400** requis/non vide ✅ |
| `platform:"foo"` (initiate, create) | **400** enum ✅ |
| `confirm-checkout-session {}` | **400** sessionId requis ✅ |
| Corps valide (uuid inexistant) → service | **404** ✅ (non cassé) |

> Tous les cas d'erreur sont rejetés **au pipe, avant le service** → **aucune
> donnée métier créée**. Chemins « corps valide → succès » non exécutés pour ne
> pas créer de paiement Stripe (couverts par PHASES 56-58).

## 27.3 Statut

✅ **PHASE 61 validée.** Contrat API durci avant Flutter, webhook/refund/release
intacts, builds ✅×3, base propre.

---

# 28. PHASE 62 — Masquage des erreurs Stripe brutes côté client

**Date :** 2026-07-18 · **Détail :**
[`phase-62-stripe-error-masking.md`](./phase-62-stripe-error-masking.md).
5 appels Stripe encapsulés + garde front. **Aucune logique paiement changée.**

## 28.1 Correctifs

- Backend : helper `failStripe` → log serveur contrôlé (`type`, `code`,
  `statusCode`, `requestId`, contexte ColiGo) + exception propre (400 input / 503
  indispo). 5 appels SDK enrobés (`sessions.retrieve/create`, 3× `refunds.create`)
  + webhook (message générique, plus de `error.message`).
- Web/Admin : `looksLikeRawStripeError` remplace tout message Stripe brut résiduel
  par un message propre (sans toucher aux messages métier ColiGo).

## 28.2 Tests runtime (compte jetable, supprimé → base 10 comptes)

| Cas | Résultat |
|---|---|
| `confirm-checkout-session {sessionId:"123"}` | **400** « Le paiement n'a pas pu être confirmé… » ✅ (était `No such checkout.session: 123`) |
| `{sessionId:"cs_invalid_xyz_000"}` | **400** message propre ✅ |
| Messages métier (`{}`, uuid inexistant) | **400/404** préservés ✅ |
| webhook sans / mauvaise signature | **400** « manquante » / « invalide » ✅ (pas de détail) |
| Scan leaks (`No such`, `pi_`, `cs_`, `sk_`, `whsec_`, `StripeInvalid`…) | **aucun** ✅ |
| Log serveur | `type=StripeInvalidRequestError code=resource_missing status=404 requestId=req_…` conservé côté serveur uniquement ✅ |

## 28.3 Statut

✅ **PHASE 62 validée.** Erreurs Stripe masquées, logs techniques côté serveur,
webhook/refund/release/BUG-12 intacts, builds ✅×3. **Dernier point visible de la
checklist pré-production levé.**

---

# 29. PHASE 63 — Préparation du déploiement staging réel

**Date :** 2026-07-18 · **Détail :**
[`phase-63-staging-deployment-prep.md`](./phase-63-staging-deployment-prep.md).
Préparation documentaire + outillage. **Aucun déploiement, aucune ressource
cloud, aucun code métier modifié.**

## 29.1 Livrables

- **Runbook** : [`../deployment/staging-deployment-runbook.md`](../deployment/staging-deployment-runbook.md) (16 sections : archi, variables, ordre, commandes, Stripe/webhook, rollback, erreurs fréquentes).
- **Smoke tests** : [`../deployment/staging-smoke-tests.md`](../deployment/staging-smoke-tests.md) (backend, web, admin, Stripe, sécurité).
- **Script** : `scripts/deployment/check-staging-env.ps1` (lecture seule, masque les secrets).
- Checklist pré-prod reclassée (bloquant staging / prod / MVP / avant Flutter).

## 29.2 Preuve — `check-staging-env.ps1`

| Fixture | Résultat |
|---|---|
| Env **mauvais** (sk_live, CORS vide, localhost, sans `/api/v1`, `whsec_change_me`) | **8 erreurs, exit 1** ; secrets masqués ✅ |
| Env **valide** (sk_test_, https, 2 origines, `/api/v1`) | **0 erreur, exit 0** ✅ |

## 29.3 Statut

✅ **PHASE 63 validée.** Déploiement staging réellement préparé, sans exécution
cloud. Builds ✅×3. Prêt à déployer **sur décision explicite**.

---

# 30. PHASE 64-B — Modèle compte unique

**Date :** 2026-07-18 · **Détail :**
[`phase-64b-single-account-model.md`](./phase-64b-single-account-model.md).
Suppression de toute logique/texte « deux comptes » (expéditeur/voyageur séparés).
**Aucune migration, aucun changement paiement/payout/refund.**

## 30.1 Règle figée

Un seul compte ColiGo : le même compte **envoie des colis** ET **publie des
trajets**. `sender`/`traveler` = **rôles transactionnels** (position dans une
réservation), pas des types de comptes. `role` ne distingue plus que
**admin vs utilisateur**.

## 30.2 Corrections

- **Backend** : gate de rôle retiré pour publier un trajet (`assertCanCreateTrip`
  + doublon `trips.service`) ; `payouts.findAll` scopé par `travelerId` pour tout
  non-admin ; `register` `role` optionnel (défaut sender).
- **Web** : register sans sélecteur de profil ; dashboard **actions doubles pour
  tous** ; wallet / mes colis / mes trajets **accessibles à tout compte** ; badge
  profil = état d'identité ; i18n neutralisé.
- **Admin** : rôle affiché = **système** (Admin/Utilisateur) ; stats/filtres
  reformulés. `bookings`/`disputes` : sender/traveler **transactionnels** conservés.
- **KYC** conservé pour transporter (garde-fou, pas un type de compte).

## 30.3 Tests runtime (compte jetable, supprimé → base 10 comptes)

| Test | Résultat |
|---|---|
| `register` sans `role` | `sender` par défaut ✅ |
| `POST /trips` (sender sans KYC) | **`TRAVELER_KYC_REQUIRED`** (KYC, plus « Seul un voyageur… ») ✅ |
| `GET /trips` / `GET /payouts` (sender) | **200** / **200 `[]`** (pas de blocage rôle) ✅ |
| Recherche finale web/admin | **0** trace « compte voyageur/expéditeur » ✅ |

## 30.4 Statut

✅ **PHASE 64-B validée.** Modèle compte unique appliqué, bloc paiement intact,
builds ✅×3, base propre.

---

# 31. PHASE 64-C — Refonte UI/UX web ciblée (Accueil + Mon espace)

**Date :** 2026-07-18 · **Détail :**
[`phase-64c-web-premium-ui.md`](./phase-64c-web-premium-ui.md).
Refonte visuelle ciblée de 2 pages + nav. **Aucun backend, logique compte unique
préservée.**

## 31.1 Décisions fondateur appliquées

- Accueil : badge **« Voyageur - Expéditeur »** (relation marketplace) au lieu de
  « Je suis un expéditeur/voyageur » ; 2 CTA conservés.
- Mon espace : badge **« Espace ColiGo » supprimé** ; menu **complet compte
  unique** (Accueil, Mon espace, Mes colis, Mes trajets, Portefeuille, Messages +
  notifications) ; bloc **« Actions rapides » entièrement refait**.

## 31.2 Changements clés

- **Nav (`AppNavbar`)** : menu **identique pour tous** (fin du branchement par
  rôle qui masquait la moitié des entrées).
- **Actions rapides** : « Que voulez-vous faire aujourd'hui ? » → 2 grandes
  actions (Envoyer un colis / Publier un trajet) + rubans secondaires (Mes colis,
  Mes trajets, Mes réservations, Portefeuille).
- **État vide activité** : message utile + CTA.
- **Polish premium** : hero, CTA, cartes étapes, pays, CTA final.

## 31.3 Recherche finale

`apps/web/src` : **0** trace « Je suis… », « compte voyageur/expéditeur »,
« Espace ColiGo » (badge), « ColiGo space », « réservé aux… ». Seul le badge
relationnel « Voyageur - Expéditeur » subsiste.

## 31.4 Statut

✅ **PHASE 64-C validée.** Accueil + Mon espace refondus, menu complet, builds
web/backend/admin ✅.

---

# 32. PHASE 64-D — Page « Modifier mes informations » + séparation KYC

**Date :** 2026-07-18 · **Détail :**
[`phase-64d-account-edit-page.md`](./phase-64d-account-edit-page.md).
Vraie page d'édition profil, séparée du KYC. **Aucun backend modifié.**

## 32.1 Problème / décision

Le bouton « Modifier » (carte Identité de `/account`) pointait vers
`/kyc?mode=identity-edit` (incohérent, et param ignoré par le KYC). → Page dédiée
**`/account/edit`** ; « Vérifier mon identité » reste vers `/kyc`.

## 32.2 Page `/account/edit`

Titre « Modifier mes informations ». Champs modifiables : **prénom, nom,
téléphone, pays, ville**. **Email en lecture seule** (le backend le retire pour un
non-admin). Endpoint réutilisé : **`PATCH /users/:id`** (aucun changement
backend). Succès → profil rafraîchi + retour `/account` ; erreurs propres.

## 32.3 Tests runtime (compte jetable, supprimé)

| Test | Résultat |
|---|---|
| Route `/account/edit` générée | ✅ |
| Bouton « Modifier » → `/account/edit` | ✅ |
| `PATCH /users/:id` (firstName/lastName/phone/city/country) | ✅ mis à jour |
| Tentative de changement d'email | ✅ **rejetée** (sanitize backend) |
| « Vérifier mon identité » → `/kyc` | ✅ inchangé |

## 32.4 Statut

✅ **PHASE 64-D validée.** Édition profil et vérification KYC séparées, builds
web/backend/admin ✅.

---

# 33. PHASE 64-E — Harmonisation UI/UX des pages web restantes

**Date :** 2026-07-18 · **Détail :**
[`phase-64e-web-ui-harmonization.md`](./phase-64e-web-ui-harmonization.md).
Audit de 13 pages + corrections ciblées. **Aucun backend, logique compte unique
préservée.**

## 33.1 Audit

13 pages auditées. La majorité (`parcels`, `trips`, `bookings`, `wallet`,
`messages`, `notifications`, `kyc`, `legal`, `travelers`, `senders`) partagent
déjà `account-page` + AppNavbar + cartes/empty-states stylés → **cohérentes,
non retouchées**. **3 écarts** corrigés : `payments/success`, `payments/cancel`,
`support`.

## 33.2 Corrections

- **Pages paiement** (`success`/`cancel`) : refonte premium — carte centrée,
  icône de statut (✔/⏱/✖), spinner, **double CTA** (Mes réservations + Mon
  espace), copie rassurante, **aucun Stripe brut** ; flux de confirmation
  **inchangé**.
- **Support** : navbar custom au menu réduit → **`AppNavbar` partagée** (menu
  compte unique complet).

## 33.3 Vérifications

| Point | Résultat |
|---|---|
| Traces « compte expéditeur/voyageur » etc. | **0** ✅ |
| Menu compte unique (toutes pages, support inclus) | ✅ |
| Soulignement onglet actif | absent ✅ |
| KYC / profil séparés (rappel 64-D) | ✅ |
| Pages paiement rassurantes, sans Stripe brut | ✅ |

## 33.4 Statut

✅ **PHASE 64-E validée.** Écarts UI corrigés, reste cohérent, builds ✅×3.

---

# 34. PHASE 64-F — Test complet du parcours utilisateur web

**Date :** 2026-07-19 · **Détail :**
[`phase-64f-full-web-user-flow.md`](./phase-64f-full-web-user-flow.md).
Test de bout en bout après refontes 64-B→64-E. **Aucun bug bloquant, aucune
correction nécessaire.**

## 34.1 Environnement

Backend `localhost:4000` (health 200) · web `localhost:3000` (dev, code courant) ·
Stripe **sk_test** (aucun live, aucune carte) · compte QA `qa64f+<ts>@coligo.test`
(**supprimé après**).

## 34.2 Résultats clés

| Test | Résultat |
|---|---|
| 18 routes web | **200 partout** ✅ |
| Liens internes + navigations impératives | **tous valides** ✅ |
| Endpoints compte unique (parcels/trips/bookings/wallet/payouts/messaging/notifications/support) | **200**, aucun blocage rôle ✅ |
| Endpoint protégé sans token | **401** ✅ |
| `PATCH /users/:id` profil | mis à jour ✅ ; email **inchangé**, `isKycVerified` **non escaladé** ✅ |
| Pages paiement (double CTA, pas de Stripe brut) | ✅ |
| Modifier → /account/edit · Vérifier → /kyc | ✅ |
| Traces « compte expéditeur/voyageur » | **0** ✅ |

## 34.3 Limites

Cycle paiement Stripe complet + création réelle colis/trajet/réservation : non
rejoués (déjà validés PHASES 56-58 ; ici vérifiés structurellement + accès
endpoints). Rendu pixel à valider par le fondateur.

## 34.4 Statut

✅ **PHASE 64-F validée.** Parcours web fonctionnel de bout en bout, compte unique
respecté, builds ✅×3. Aucun changement de code (phase de test).

---

# 35. PHASE 64-G — Nettoyage final web avant Flutter

**Date :** 2026-07-19 · **Détail :**
[`phase-64g-final-web-cleanup-before-flutter.md`](./phase-64g-final-web-cleanup-before-flutter.md).
Dernier audit + corrections ciblées + synthèse de référence Flutter.

## 35.1 Audit

Responsive **OK** (tous les composants ont leurs breakpoints, aucun débordement) ·
FR/EN **cohérent** · états vides **propres** · erreurs **propres** (pas de Stripe
brut/JSON) · liens sensibles **tous valides**.

## 35.2 Corrections compte unique (blocages UI par rôle supprimés)

| Fichier | Correction |
|---|---|
| `parcels/new` | `role !== 'sender'` bloquait la création → **retiré** |
| `trips/new` | `role !== 'traveler'` bloquait la publication → **retiré** (KYC seul garde-fou) |
| `trips/[id]/edit`, `parcels/[id]/edit` | propriété par **id** au lieu du rôle |
| `matching` | CTAs neutralisés |
| `users/[id]/public` | badge rôle → **« Membre ColiGo »** |
| `travelers` / `senders` | états vides + CTA de création |

> C'étaient de **vrais bugs** : un compte `sender` (défaut) ne pouvait ni publier
> ni éditer un trajet côté web, alors que le backend l'autorise (64-B).

## 35.3 Référence Flutter

Synthèse produite (navigation, écrans prioritaires, composants, règles produit à
ne pas casser) — cf. doc §11.

## 35.4 Limite

Profil public : activité affichée selon le rôle (trajets **ou** colis) au lieu des
deux — écart mineur documenté, suivi séparé.

## 35.5 Statut

✅ **PHASE 64-G validée.** Web figé comme référence, compte unique renforcé,
builds ✅×3.

---

# 36. PHASE 64-G-FIX — Profil public : trajets ET colis

**Date :** 2026-07-19 · **Détail :**
[`phase-64g-fix-public-profile-activity.md`](./phase-64g-fix-public-profile-activity.md).
Lève la dernière limite de 64-G. **Aucun backend, aucun nouvel endpoint.**

## 36.1 Correction

`/users/[id]/public` affichait l'activité selon `profile.role` (trajets **ou**
colis). Désormais : **deux sous-blocs toujours affichés** — « Trajets publiés » +
« Colis publiés » — pour tout membre, sans branche de rôle. Compteur résumé
combiné (publications). Données déjà chargées (`/trips` + `/parcels`, filtrées par
id) — **rien ajouté côté backend**.

## 36.2 Vérifications

| Point | Résultat |
|---|---|
| `profile.role` dans l'activité | **0** ✅ |
| Deux sections (trajets + colis) toujours présentes | ✅ |
| États vides (« Aucun trajet/colis public pour le moment. ») | ✅ |
| Badge neutre « Membre ColiGo » conservé | ✅ |
| Termes deux-comptes | **0** ✅ |
| Builds web/backend/admin | ✅×3 |

> Serveur `next dev` :3000 → 500 transitoires après un `pnpm build` concurrent
> (écrase `.next`) ; touche aussi `/wallet` inchangée → artefact d'environnement,
> pas un bug. Build prod = autoritatif (✅).

## 36.3 Statut

✅ **PHASE 64-G-FIX validée.**

---

# 37. PHASE 65 — Architecture Flutter Android + iOS

**Date :** 2026-07-19 · **Détail :**
[`../mobile/phase-65-flutter-architecture.md`](../mobile/phase-65-flutter-architecture.md).
Scaffold Flutter (Android **et** iOS). **Pas de développement complet, pas de
paiement mobile, aucun backend touché.**

## 37.1 Créé

`apps/mobile` : **32 fichiers Dart** (app/core/features/shared) + `pubspec.yaml`
(go_router, riverpod, dio, flutter_secure_storage, intl), `analysis_options.yaml`,
`.gitignore`, README. Thème aligné web, navigation basse **compte unique** (5
onglets identiques pour tous), API client (Dio + Bearer + erreurs propres),
stockage token **Keychain/Keystore**, garde d'auth.

## 37.2 Contraintes

- **Flutter non installé** sur la machine (Windows) → `pub get`/`analyze`/`build`
  **non exécutés** ici ; à lancer par le dev. Scaffold écrit à la main (APIs
  standard), à valider par `flutter analyze`.
- **Build iOS impossible sur Windows** (macOS + Xcode requis) ; l'architecture
  reste 100 % compatible iOS.
- `android/` et `ios/` à générer via `flutter create --platforms=android,ios .`
  (App/Bundle ID `com.coligo.app`).

## 37.3 Statut

✅ **PHASE 65 validée (architecture).** Compilation Flutter à finaliser (PHASE
66). Builds web/backend/admin inchangés (✅).

---

# 38. PHASE 66 — Installation Flutter + analyze — ⛔ BLOQUÉE

**Date :** 2026-07-19 · **Détail :**
[`../mobile/phase-66-flutter-install-analyze.md`](../mobile/phase-66-flutter-install-analyze.md).

**Flutter n'est pas installé** sur la machine (Windows) : `flutter`/`dart`
introuvables, `FLUTTER_ROOT` vide, **Android SDK absent**. Conformément au « Cas
B » : **aucun code du scaffold modifié, aucun résultat de compilation
revendiqué.**

## 38.1 Résultats

| Étape | Résultat |
|---|---|
| Flutter installé | ❌ non |
| Dart installé | ❌ non |
| Android SDK | ❌ non |
| `flutter create` (android/ios) | ⛔ non exécuté |
| `pub get` / `analyze` / `test` / `build apk` | ⛔ non exécutés |
| iOS | ⛔ macOS + Xcode requis |
| Scaffold PHASE 65 | ✅ intact (32 `.dart`) |

## 38.2 Livrable

Documentation des **étapes d'installation Windows** (Flutter + Android Studio/SDK)
et de la **procédure à relancer** après installation (`flutter create` → `pub get`
→ `analyze` → `test` → `build apk` → `run`), avec les ajustements probables
(CardTheme, icônes lucide).

## 38.3 Statut

⛔ **PHASE 66 BLOQUÉE** — à relancer après installation de Flutter. Aucun code
modifié (docs uniquement).

---

# 39. QA MOBILE FLUTTER — PHASE 71 (2026-07-19)

QA complète du MVP mobile (PHASES 67→70) au **niveau code + contrat**, backend lu
en lecture seule. Détail : [`../mobile/phase-71-mobile-qa.md`](../mobile/phase-71-mobile-qa.md).

## 39.1 Résultats

| Élément | Résultat |
|---|---|
| Parcours revus (auth, compte, colis, trajets, marketplace, réservations, messages, wallet, notifications, KYC, support, legal) | ✅ 12/12 conformes |
| Endpoints app ↔ backend | ✅ tous confirmés existants |
| Routes de navigation | ✅ 17/17 valides, aucune boucle GoRouter |
| Parsing JSON ↔ réponses réelles | ✅ conforme (tolérant aux champs absents) |
| `flutter analyze` | ✅ 0 erreur |
| `flutter test` | ✅ 35/35 vert |
| `flutter build apk --debug` | ⏸️ non retenté (RAM) |

## 39.2 Bugs

- **BUG-71-01 (mineur, corrigé)** : libellés de paiement `requires_action` /
  `cancelled` non traduits (snake_case brut dans le wallet) → labels FR/EN ajoutés
  + test. Aucun bug **bloquant** trouvé.
- Non bloquants documentés : badge KYC = instantané de session ; code mort
  `placeholder_screen.dart` ; **CORS** bloque Flutter Web contre le backend local
  (sans objet en natif).

## 39.3 Statut

✅ **PHASE 71 VALIDÉE** — QA code+contrat OK, 1 correctif mineur. QA réseau
runtime à rejouer sur **émulateur Android** (test visuel dédié).

---

# 40. REFONTE UI/UX MOBILE — PHASE 72 (2026-07-19)

Refonte visuelle premium (UI/UX uniquement) alignée sur le web ColiGo. Détail :
[`../mobile/phase-72-mobile-ui-ux-premium.md`](../mobile/phase-72-mobile-ui-ux-premium.md).

| Élément | Résultat |
|---|---|
| Design system `lib/shared/ui/` créé | ✅ 13 composants + barrel |
| Thème global enrichi + largeur responsive | ✅ |
| Écrans redesignés | ✅ tous (accueil, compte, colis/trajets, marketplace, réservations, messages, wallet, notifications, KYC, support, legal, auth) |
| Logique / routes / endpoints | ✅ **inchangés** |
| Dépendances ajoutées | ✅ **aucune** |
| Code mort supprimé | ✅ `button_spinner`, `placeholder_screen`, `comingSoon` |
| `flutter analyze` / `flutter test` | ✅ 0 erreur / 35/35 vert |
| `flutter build apk --debug` | ⏸️ non retenté (RAM) |

**À faire :** test visuel (Chrome / émulateur Android) pour valider le rendu.
