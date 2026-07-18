# ColiGo — Runbook de déploiement STAGING (PHASE 63)

> **Aucun déploiement n'est exécuté par ce document.** Il décrit la procédure
> exacte à suivre le jour du déploiement staging. Aucun secret réel ici.
> Compléments : [`staging-readiness.md`](./staging-readiness.md) ·
> [`staging-smoke-tests.md`](./staging-smoke-tests.md) ·
> [`technical-deployment.md`](./technical-deployment.md) (prod).

**Staging = Stripe TEST uniquement. Jamais de `sk_live`.**

---

## 1. Objectif

Déployer backend + web + admin de ColiGo dans un environnement **staging** isolé
(données jetables), pour valider le cycle complet avant Flutter et avant la
production. Le code est déjà staging-ready (phases 60-62) : ce runbook porte sur
l'**infrastructure et la configuration**, pas sur le code.

## 2. Prérequis locaux

- Node 20+, pnpm, accès au dépôt sur le commit à déployer (tag conseillé).
- `az` CLI connecté (`az login`) **si** déploiement Azure CLI.
- Builds verts en local :
  ```bash
  pnpm install
  pnpm --filter @coligo/backend-api build
  pnpm --filter @coligo/web build
  pnpm --filter @coligo/admin build
  ```
- Fichier `.env.staging` renseigné (copie de `.env.staging.example`) **validé** :
  ```powershell
  powershell -File scripts/deployment/check-staging-env.ps1 -EnvFile .env.staging
  ```
  Doit sortir « environnement staging valide » (exit 0).

## 3. Prérequis Azure / cloud

Ressources à provisionner (hors périmètre de ce document — **aucune créée ici**) :

| Ressource | Service recommandé | Note |
|---|---|---|
| Backend API | Azure App Service (Node 20) ou Container Apps | expose `/api/v1`, TLS géré par la plateforme |
| Web utilisateur | Azure Static Web Apps ou App Service Node | build Next.js |
| Admin | App Service Node **à accès restreint** (IP / auth plateforme) | back-office |
| Base de données | Azure Database for PostgreSQL Flexible Server | SSL (`?sslmode=require`) |
| Stockage KYC | Azure Blob Storage, **conteneur privé** | sinon disque éphémère (voir §14 risques) |
| Secrets | Azure Key Vault / App Settings | jamais dans le dépôt |
| Emails | Resend ou Brevo (optionnel en staging) | sinon mode `console` |

## 4. Architecture cible

```
  Navigateur ─┬─▶ staging.coligo.example        (Web  · Next.js)
              └─▶ admin-staging.coligo.example  (Admin · Next.js, accès restreint)
                          │
                          ▼   NEXT_PUBLIC_API_URL = https://api-staging.coligo.example/api/v1
                 api-staging.coligo.example      (Backend · NestJS /api/v1)
                          │
             ┌────────────┼───────────────┬───────────────┐
             ▼            ▼               ▼               ▼
        PostgreSQL   Azure Blob      Stripe (TEST)   OpenAI (option.)
        (Flexible)   (KYC privé)     + webhook        Emails (Resend/Brevo, option.)
```

- Un seul backend expose l'API sous `/api/v1`.
- Web et admin lisent la **même** `NEXT_PUBLIC_API_URL` (build-time).
- Webhook Stripe → `https://api-staging.coligo.example/api/v1/payments/webhook`.

## 5. Variables d'environnement à injecter

Source : [`.env.staging.example`](../../.env.staging.example). Injecter via les
**App Settings / Key Vault**, jamais dans le dépôt. Obligatoires :

| Variable | Portée | Rappel |
|---|---|---|
| `NODE_ENV=staging` | backend | active synchronize + CORS strict |
| `PORT` | backend | 4000 (ou fourni par la plateforme) |
| `DATABASE_URL` | backend | avec `?sslmode=require` |
| `JWT_ACCESS_SECRET` | backend | fort (`openssl rand -hex 32`) |
| `CORS_ORIGINS` | backend | web **et** admin staging (sinon refus de démarrage) |
| `PUBLIC_WEB_APP_URL` / `STRIPE_WEB_APP_URL` | backend | URL web staging |
| `STRIPE_SECRET_KEY` | backend | **`sk_test_…`** |
| `STRIPE_WEBHOOK_SECRET` | backend | `whsec_…` du Dashboard (§11) |
| `NEXT_PUBLIC_API_URL` | web + admin | `…/api/v1`, **build-time** |
| (option.) `FILE_STORAGE_DRIVER=azure` + `AZURE_STORAGE_*` | backend | KYC persistant |
| (option.) `EMAIL_PROVIDER` + clé | backend | e-mails réels |
| (option.) `OPENAI_API_KEY` | backend | IA (sinon dégradée) |

Vars **déclarées mais non lues** (informer, sans impact) : `JWT_REFRESH_SECRET`,
`PUBLIC_ADMIN_APP_URL`, `STRIPE_CONNECT_CLIENT_ID`, `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN`.

## 6. Ordre de déploiement

1. **PostgreSQL** provisionné + `DATABASE_URL` prête (base vide, jetable).
2. **Backend** déployé (au 1er démarrage, `synchronize:true` crée le schéma).
3. Vérifier `GET /api/v1/health` → 200.
4. **Créer le compte admin staging** (§12).
5. **Web** déployé avec `NEXT_PUBLIC_API_URL`.
6. **Admin** déployé avec `NEXT_PUBLIC_API_URL` (accès restreint).
7. **Stripe Dashboard** : endpoint webhook + secret (§10-11).
8. **Smoke tests** (§13, détail dans `staging-smoke-tests.md`).

## 7. Commandes backend

```bash
# Build
pnpm --filter @coligo/backend-api build
# Démarrage (App Service / conteneur)
node apps/backend/api/dist/main.js      # = start:prod
# Le schéma est auto-créé au boot (staging, synchronize:true) — voir §14.
```

> App Service Node : `startup command` = `node apps/backend/api/dist/main.js`
> (ou `pnpm --filter @coligo/backend-api start:prod`). Injecter toutes les
> variables backend.

## 8. Commandes web

```bash
# NEXT_PUBLIC_API_URL doit être défini AU BUILD (variable build-time Next.js)
NEXT_PUBLIC_API_URL=https://api-staging.coligo.example/api/v1 \
  pnpm --filter @coligo/web build
pnpm --filter @coligo/web start           # ou déploiement Static Web App
```

## 9. Commandes admin

```bash
NEXT_PUBLIC_API_URL=https://api-staging.coligo.example/api/v1 \
  pnpm --filter @coligo/admin build
pnpm --filter @coligo/admin start
```

> Restreindre l'accès admin (IP allow-list / auth de plateforme) — le back-office
> ne doit pas être public.

## 10. Configuration Stripe Dashboard (mode test)

1. Dashboard Stripe → **mode Test**.
2. Récupérer la **clé secrète de test** (`sk_test_…`) → `STRIPE_SECRET_KEY`.
3. Developers → Webhooks → **Add endpoint**.

## 11. Configuration webhook Stripe

- **URL** : `https://api-staging.coligo.example/api/v1/payments/webhook`
- **Events à cocher** :
  `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
  `checkout.session.async_payment_failed`, `payment_intent.payment_failed`.
- Copier le **Signing secret** (`whsec_…`) → `STRIPE_WEBHOOK_SECRET` (redémarrer
  le backend). **Ne jamais** committer ce secret.
- Le webhook devient la **source de vérité** du paiement (validé PHASE 58).

## 12. Compte admin staging

Le projet ne fournit pas de commande de seed admin dédiée. Options :

1. **Register puis élévation SQL** (base jetable) :
   ```sql
   -- après register via l'API :
   UPDATE users SET role = 'admin' WHERE email = 'admin-staging@coligo.example';
   ```
2. Vérifier la connexion admin (`admin-staging.coligo.example`, login).

> Ne pas réutiliser un mot de passe de production. Compte staging = jetable.
> **Ne pas** recréer les comptes QA purgés en PHASE 59.

## 13. Smoke tests

Exécuter la liste complète de [`staging-smoke-tests.md`](./staging-smoke-tests.md) :
backend (health, CORS, auth, 401), web (login/register/dashboard, retours
paiement), admin (login, users/payments/payouts/disputes), Stripe test (checkout
→ webhook → paid → refund/release), sécurité (pas de `sk_live`, erreurs Stripe
masquées, CORS sans wildcard, secrets non exposés).

## 14. Rollback

| Cible | Action |
|---|---|
| **Backend** | redéployer le **commit précédent** (App Service : swap de slot ou redeploy tag N-1) ; `node dist/main.js` du build précédent |
| **Web / Admin** | redéployer le build précédent (Static Web App : version antérieure ; App Service : slot swap) |
| **Base de données** | restaurer depuis un **backup** (`pg_dump` avant déploiement ; cf. `phase-59` pour le pattern) : `psql -d <db> -f backup.sql` sur une base vide |
| **Webhook Stripe** | **désactiver** l'endpoint staging dans le Dashboard (Developers → Webhooks → Disable) pour stopper les tentatives |
| **Vérif post-rollback** | `GET /api/v1/health` 200 ; login ; un smoke test paiement |
| **Logs** | **conserver** les logs de l'incident (plateforme) avant tout re-déploiement |

> ⚠️ `synchronize:true` en staging : un rollback de code qui **retire** une
> colonne ne supprime pas la colonne en base (sans risque), mais un rollback qui
> **réintroduit** une entité ancienne peut diverger. **Toujours** un backup DB
> avant chaque déploiement staging.

## 15. Erreurs fréquentes

| Symptôme | Cause probable | Correctif |
|---|---|---|
| Backend refuse de démarrer | `CORS_ORIGINS` vide en staging | renseigner web + admin |
| Backend crash au boot | `STRIPE_SECRET_KEY` non `sk_test_` | mettre une clé de test (le code refuse le reste) |
| 404 sur tous les appels front | `NEXT_PUBLIC_API_URL` sans `/api/v1` | corriger + **rebuild** web/admin |
| CORS bloqué navigateur | origine web/admin absente de `CORS_ORIGINS` | ajouter l'origine exacte |
| Webhook 400 en boucle | `STRIPE_WEBHOOK_SECRET` erroné | recopier le `whsec_` du Dashboard |
| KYC perdus au redéploiement | `FILE_STORAGE_DRIVER=local` (éphémère) | passer à `azure` |
| Paiement confirmé mais pas `paid` | webhook non branché | vérifier endpoint + events (§11) |

## 16. Critères de validation finale

- [ ] `check-staging-env.ps1` → exit 0.
- [ ] Builds backend/web/admin verts.
- [ ] `GET /api/v1/health` = 200.
- [ ] Login web + admin OK ; endpoint protégé = 401 sans token.
- [ ] Cycle paiement test complet : checkout → **webhook** → `paid` → release → payout ; refund test OK.
- [ ] Aucune erreur Stripe brute côté client (PHASE 62) ; aucun `sk_live`/secret exposé.
- [ ] CORS sans wildcard ; Swagger selon décision (`SWAGGER_ENABLED`).
- [ ] Backup DB pris avant le déploiement (pour rollback).
