# ColiGo — PHASE 55 : Compte & sécurité

**Date :** 2026-07-18
**Périmètre :** `apps/backend/api` (auth, users, entités) + `apps/web` (pages
compte). **Aucune dépendance ajoutée** (crypto natif + bcryptjs existant).
**Builds :** backend ✅ exit 0 · web ✅ exit 0.

---

## 1. Diagnostic initial (avant modification)

| Constat | État avant |
|---|---|
| Refresh token | **absent** (`JWT_REFRESH_SECRET` déclaré mais jamais lu) |
| Logout serveur | **absent** |
| Reset mot de passe | **absent** |
| Vérification email | **absente** (`isEmailVerified` existait, aucun déclencheur) |
| Suppression compte | **absente** |
| Migrations | aucune — `synchronize: true` hors prod (tables auto-créées) |
| Access token | JWT 7 j, stateless |

---

## 2. Ce qui a été implémenté

### 2.1 Entités (auto-créées par `synchronize`)

| Table | Rôle | Sécurité |
|---|---|---|
| `refresh_tokens` | sessions longue durée | `tokenHash` **bcrypt**, `revokedAt`, `expiresAt`, `userAgent`, `ipAddress`, `replacedByTokenId` |
| `password_reset_tokens` | reset mdp | `tokenHash` bcrypt, `usedAt` (usage unique), expiration |
| `email_verification_tokens` | vérif email | idem |

Champs ajoutés à `users` : `emailVerifiedAt` (nullable), `deletedAt` (nullable,
marqueur de suppression logique).

### 2.2 Stratégie de token (jamais de token brut stocké)

Token brut = `<uuid>.<secret>`. Seul le **bcrypt du `secret`** est persisté. À la
vérification : lookup par `uuid` (validé au format UUID pour éviter les erreurs
Postgres), puis `bcrypt.compare`. Le token brut n'est **jamais** journalisé ni
stocké. Centralisé dans `TokensService`.

### 2.3 Durées de vie (documentées)

| Token | Durée | Choix |
|---|---|---|
| **Access token (JWT)** | **7 jours** (inchangé) | **Conservé volontairement** : le web stocke et réutilise ce token ; le raccourcir sans intercepteur de refresh côté web casserait les sessions. Le refresh token permet de le renouveler. À raccourcir en PHASE mobile avec un intercepteur. |
| Refresh token | 30 jours | rotation à chaque usage |
| Reset mot de passe | 45 minutes | usage unique |
| Vérification email | 48 heures | usage unique |

### 2.4 Endpoints ajoutés

| Méthode | Chemin | Auth | Rôle |
|---|---|---|---|
| POST | `/auth/refresh` | non | rotation access+refresh |
| POST | `/auth/logout` | non (refresh dans body) | révoque le refresh token |
| POST | `/auth/logout-all` | **JWT** | révoque tous les refresh de l'utilisateur |
| POST | `/auth/forgot-password` | non | envoie un lien (réponse générique) |
| POST | `/auth/reset-password` | non | change le mdp, révoque les sessions |
| POST | `/auth/verify-email` | non | marque `emailVerifiedAt` |
| POST | `/auth/resend-verification-email` | **JWT** | renvoie un lien (anti-spam) |
| DELETE | `/users/me` | **JWT** | suppression de compte (soft + anonymisation) |

`register` et `login` **conservent leur réponse** (`user` + `accessToken`) et
**ajoutent** `refreshToken` (champ additif, rétrocompatible).

---

## 3. Comportements clés

**Refresh + rotation :** chaque `/auth/refresh` révoque l'ancien token et en émet
un nouveau. Un token déjà utilisé (rotation), révoqué (logout), expiré ou d'un
compte supprimé est refusé (401).

**Reset :** réponse **générique** que l'email existe ou non (anti-énumération).
Token à usage unique, expiration 45 min. Le reset **révoque toutes les sessions**
(refresh tokens) de l'utilisateur.

**Vérification email — « soft » :** un token est créé à l'inscription et envoyé
(console/skipped). Le login **n'est PAS bloqué** tant que l'email n'est pas
vérifié → aucun compte existant (ni QA) n'est cassé. Le durcissement (« hard
enforcement ») est une décision produit ultérieure. Resend limité à 3 / 15 min.

**Suppression de compte :** soft delete **conforme** :
- confirmation par mot de passe obligatoire ;
- **protection du dernier administrateur actif** (refus si ≤ 1) ;
- PII anonymisées (`email` → `deleted+<id>@coligo.invalid`, nom → « Compte
  supprimé », téléphone effacé) ;
- `deletedAt` renseigné, `accountStatus = banned`, mot de passe rendu inutilisable ;
- **refresh tokens révoqués**, login + refresh + access token refusés ensuite ;
- **AUCUNE donnée financière supprimée** (bookings, payments, payouts, disputes
  conservés pour l'audit).

Le `JwtAuthGuard` rejette désormais un compte `deletedAt` : même un access token
JWT encore valide (fenêtre ≤ 7 j) est refusé immédiatement après suppression.

---

## 4. Tests runtime exécutés (tous ✅)

| Domaine | Vérifié |
|---|---|
| register/login | renvoient `accessToken` **et** `refreshToken` ; `passwordHash` jamais exposé |
| refresh valide | 201, nouveau couple de tokens |
| **rotation** | ancien refresh après usage → **401** |
| logout | 201 ; refresh après logout → **401** |
| token invalide | **401** (corrigé — était 500 sur id non-UUID, voir §6) |
| forgot-password | **réponse identique** email existant / inexistant |
| email mode console | **`skipped`** — aucun envoi réel |
| reset token valide | mdp changé ; ancien mdp → 401 ; nouveau → 201 |
| reset token réutilisé | **400** |
| verify-email | `emailVerifiedAt` + `isEmailVerified` → true ; réutilisation → 400 ; resend idempotent |
| delete sans auth / sans mdp / mauvais mdp | 401 / 400 / 403 |
| delete avec bon mdp | anonymisé, `banned`, `deletedAt` ; login/refresh/access → 401 ; refresh actifs = 0 |
| **données financières** | **inchangées** (29 bookings, 17 payments, 4 payouts, 10 disputes) |
| stockage tokens | `tokenHash` = **bcrypt `$2b$`** ; jamais de token brut |

---

## 5. Sécurité — synthèse

- ✅ Tokens **hashés** (bcrypt), jamais en clair, jamais journalisés.
- ✅ Expiration + usage unique (reset, vérif).
- ✅ **Pas d'énumération** d'utilisateurs (forgot-password générique).
- ✅ Reset **révoque** toutes les sessions.
- ✅ Compte supprimé : login, refresh **et** access token refusés.
- ✅ Dernier admin protégé.
- ✅ Aucune donnée financière supprimée.
- ⚠️ **Limite assumée (stateless JWT)** : hors suppression de compte, un access
  token émis reste valide jusqu'à expiration (≤ 7 j) même après `logout` — le
  logout révoque le **refresh**, pas l'access token en cours. `logout-all` +
  reset révoquent les refresh. Durcir = raccourcir le JWT (décision D-E).
- ✅ **Admin QA non supprimé** : accidentellement supprimé pendant un test de la
  protection dernier-admin, puis **immédiatement restauré** (données QA locales).

---

## 6. Bugs corrigés pendant l'implémentation

| Bug | Correction |
|---|---|
| `/auth/refresh` avec un token dont l'id n'est pas un UUID → **500** (Postgres) | Validation du format UUID dans `TokensService.parse` avant lookup → **401** propre |
| Révocation inopérante : `revokedAt` jamais persisté (critère `{ id, revokedAt: undefined }` cassait l'`update` TypeORM) | Critère simplifié à `{ id }` → rotation et logout révoquent réellement |
| `RefreshTokenEntity.ipAddress` type « Object » refusé par Postgres | `@Column({ type: 'varchar', length: 64 })` explicite |

---

## 7. Web

Pages ajoutées (thème existant `auth-screen`, i18n FR/EN via `useLanguage` —
**architecture PHASE 54 respectée**, aucune nouvelle infra i18n) :

- `/forgot-password` · `/reset-password` (lit `?token=`) · `/verify-email`
  (vérifie au montage).
- `/login` : lien **« Mot de passe oublié ? »** ajouté (FR/EN).
- `/account` : section **« Compte et sécurité »** — bouton **Déconnexion**
  (révoque le refresh serveur via `logoutSession`) + bouton **Supprimer mon
  compte** (confirmation + mot de passe).

`lib/api.ts` : `refreshToken` stocké/effacé avec la session, helpers
`getRefreshToken`, `logoutSession`. **Aucun token affiché à l'écran.** Login et
register inchangés dans leur design.

---

## 8. Limites restantes / à faire

| Point | État |
|---|---|
| **Hard enforcement** vérif email (bloquer certaines actions si non vérifié) | Non fait — **décision produit** (soft verification en place) |
| Raccourcir le JWT + intercepteur refresh web/mobile | Non fait — décision D-E |
| `JWT_REFRESH_SECRET` | Toujours inutilisé (refresh tokens opaques, pas des JWT) — à retirer de `.env.example` ou ignorer |
| Purge des tokens expirés | Pas de tâche de nettoyage planifiée (volumétrie faible en MVP) |
| Envoi email réel | Non — `EMAIL_PROVIDER=console` (aucun envoi) |

---

## 9. Impact

**Mobile :** le contrat auth s'enrichit — `refreshToken` au login/register,
`/auth/refresh`, `/auth/logout`. **Stockage sécurisé requis** côté Flutter
(`flutter_secure_storage`). Suppression de compte disponible (`DELETE /users/me`)
→ **exigence store levée côté API**. Voir `mobile-api-contract.md`.

**Production :** reset mdp, vérif email et suppression de compte sont désormais
**présents** (bloquants P-2/P-3/P-4 de la checklist pré-prod → levés côté API).
Restent : webhook Stripe, i18n, décision durcissement JWT.

---

## 10. Commandes de build

```bash
pnpm --filter @coligo/backend-api build   # ✅ exit 0
pnpm --filter @coligo/web build           # ✅ exit 0
```

> Note runtime : le serveur backend a été lancé manuellement
> (`node dist/main.js` avec `.env` chargé) pour les tests, `synchronize` ayant
> auto-créé les 3 tables de tokens. Redémarrer proprement via `pnpm dev:api`.
