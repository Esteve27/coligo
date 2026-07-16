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

### BUG-01 — 🔴 BLOQUANT — L'inscription web est cassée (contrat web ↔ API)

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

### BUG-02 — 🔴 BLOQUANT (produit) — Aucun utilisateur ne peut devenir voyageur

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

### BUG-03 — 🟠 IMPORTANT — Ownership renvoie 400 au lieu de 403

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

### BUG-04 — 🟠 IMPORTANT — Identifiants PostgreSQL incohérents

- `docker-compose.yml` crée `coligo` / `coligo_password` / base `coligo`.
- `apps/backend/api/.env` et `.env` racine utilisent
  `postgresql://postgres:postgres@localhost:5432/coligo`.
- L'API fonctionne actuellement **parce qu'un PostgreSQL local hors compose**
  écoute sur 5432 (le daemon Docker est arrêté). Quiconque suit la procédure
  documentée (`docker compose up -d`) obtiendra un **échec de connexion**.
- **Impact :** la QA n'est pas reproductible sur une machine propre.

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
| 2 | **Rôle `traveler` inatteignable** (BUG-02) | Bloque trajets → matching → réservation → paiement → litiges (E, F, J en cascade) |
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

### Bugs bloquants (à traiter en premier)

1. **BUG-01** — Réparer le contrat d'inscription web ↔ API (`role`). *Le produit
   n'est pas lançable tant que l'inscription renvoie 400.*
2. **BUG-02** — Permettre à un utilisateur de devenir `traveler`
   (rôle à l'inscription et/ou bascule de rôle explicite), **sans jamais**
   autoriser l'auto-attribution d'`admin`.

### Bugs importants

3. **BUG-03** — Uniformiser ownership → `ForbiddenException` (403) dans
   `parcels.service.ts` et `trips.service.ts`. *Modifie le backend métier :
   hors périmètre de PHASE 50-1, à faire en 50-2.*
4. **BUG-04** — Aligner `DATABASE_URL` et `docker-compose.yml`.

### Améliorations API mobile

5. **Refresh token** — absent. JWT 7 jours, expiration = déconnexion sèche.
6. **`GET /kyc/me`** renvoie un corps vide (pas `{}`/`null` explicite).
7. **Pas de `POST /auth/logout`** — déconnexion purement côté client.
8. **Pagination** — aucune sur `/parcels`, `/trips`, `/notifications/me` : à
   confirmer avant d'afficher des listes en mobile.

### Points à confirmer

9. Créer un **compte admin de QA** documenté pour rendre le parcours L testable.
10. Rejouer les parcours **C, D, E, F, G, H, I, J, L** une fois BUG-01/BUG-02 corrigés.
11. Confirmer le comportement email `console` → `SKIPPED` **en runtime**.

### Risques avant Flutter

- **Le contrat d'inscription est cassé** : commencer Flutter sur l'auth
  reproduirait exactement BUG-01 dans le mobile.
- **Dérive de contrat web ↔ API non détectée par les builds** : BUG-01/BUG-03
  montrent que « build vert » ≠ « API conforme ». Le mobile a besoin d'un contrat
  figé — voir [`docs/mobile/mobile-api-contract.md`](../mobile/mobile-api-contract.md).
- **Cœur de la marketplace jamais exercé de bout en bout** : le chemin
  trajet → matching → réservation → paiement → livraison n'a **jamais** été
  validé en runtime. C'est le risque n°1 du projet.

---

## 9. Traçabilité

Session exécutée via `curl` contre `http://localhost:4000/api/v1` le 2026-07-16.
Aucun code applicatif, aucun `package.json`, aucune dépendance, aucun état Git
n'a été modifié. Seuls des documents ont été créés.
