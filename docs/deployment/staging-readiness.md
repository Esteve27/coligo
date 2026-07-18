# ColiGo — Préparation staging (PHASE 60)

**Date :** 2026-07-18
**Nature :** audit staging complet + **3 petites corrections config/sécurité**.
**Pas de déploiement, pas de Flutter, pas de clé live.**
**Builds :** backend ✅ · web ✅ · admin ✅.

> Objectif : rendre backend/web/admin **déployables en staging** de façon
> cohérente, sans toucher au bloc paiement/payout/refund déjà validé
> (phases 55-58) ni démarrer le mobile.

---

## 1. État actuel

| Élément | État |
|---|---|
| Cycle paiement complet (Stripe test, webhook signé, fallback, release, payout, refund total/partiel, litiges, BUG-11/12) | ✅ validé runtime (phases 56-58) |
| Purge QA | ✅ PHASE 59 |
| Backend build / web build / admin build | ✅ / ✅ / ✅ |
| API health (dev) | ✅ 200 |
| Config staging (CORS strict, Swagger, .env.staging.example) | ✅ préparée PHASE 60 |
| Migrations DB | ❌ absentes (`synchronize` — voir §6) |
| E-mails réels | ⚙️ mode `console` (aucun envoi) tant que `EMAIL_PROVIDER` vide |
| Stockage KYC | ⚙️ `local` (éphémère en conteneur) — `azure` pour persistance |

## 2. Prérequis staging

1. Postgres managé (SSL) accessible + `DATABASE_URL`.
2. Secrets forts `JWT_ACCESS_SECRET`.
3. Compte Stripe **test** + endpoint webhook staging (`STRIPE_WEBHOOK_SECRET`).
4. URLs publiques web/admin/api décidées (DNS/TLS).
5. `CORS_ORIGINS` renseigné (**obligatoire** en staging — sinon le backend
   refuse de démarrer, cf. §4).
6. Décision stockage KYC : `local` (démo) ou `azure` (persistant).
7. Décision e-mails : `console` (aucun envoi) ou provider réel.

## 3. Variables d'environnement (audit réel)

Noms = ceux **réellement lus par le code**. Exemple complet :
[`../../.env.staging.example`](../../.env.staging.example).

| Variable | Utilisée par | Oblig. staging | Exemple safe | Secret | Dans .env.example | Risque si absente |
|---|---|:--:|---|:--:|:--:|---|
| `NODE_ENV` | backend | oui | `staging` | non | oui | synchronize/CORS mal évalués |
| `PORT` | backend | non | `4000` | non | oui | défaut 4000 |
| `DATABASE_URL` | backend (TypeORM) | **oui** | `postgresql://…?sslmode=require` | **oui** | oui | backend ne démarre pas |
| `JWT_ACCESS_SECRET` | auth | **oui** | `change_me` (32b) | **oui** | oui | crash / auth cassée |
| `JWT_REFRESH_SECRET` | — (déclaré, **non lu**) | non | `change_me` | oui | oui | aucun (trompeur) |
| `CORS_ORIGINS` | main.ts | **oui** | `https://staging…,https://admin…` | non | oui | **backend refuse de démarrer** (§4) |
| `PUBLIC_WEB_APP_URL` | e-mails, retours paiement | oui | `https://staging.coligo.example` | non | oui | liens = `localhost:3000` |
| `STRIPE_WEB_APP_URL` | fallback retours paiement | oui | idem web | non | oui | fallback `localhost:3000` |
| `PUBLIC_ADMIN_APP_URL` | — (déclaré, **non lu**) | non | `https://admin-staging…` | non | oui | aucun |
| `STRIPE_SECRET_KEY` | paiements | **oui** | `sk_test_…` | **oui** | oui | paiement KO. **Jamais `sk_live`** |
| `STRIPE_WEBHOOK_SECRET` | webhook | **oui** | `whsec_…` | **oui** | oui | webhook rejette tout (400) |
| `STRIPE_CHECKOUT_SUCCESS_PATH` | retour paiement | non | `/bookings?payment=success` | non | oui | défaut = même valeur |
| `STRIPE_CHECKOUT_CANCEL_PATH` | retour paiement | non | `/bookings?payment=cancelled` | non | oui | défaut = même valeur |
| `MOBILE_APP_SCHEME` | deep link paiement mobile | non (préparé) | `coligo` | non | oui | défaut `coligo` |
| `STRIPE_CONNECT_CLIENT_ID` | — (déclaré, **non lu**) | non | `ca_…` | oui | oui | aucun |
| `EMAIL_PROVIDER` | e-mails | non | *(vide = console)* | non | oui | mode console (aucun envoi) |
| `EMAIL_FROM` | e-mails | non | `no-reply@staging…` | non | oui | défaut exemple |
| `RESEND_API_KEY` / `BREVO_API_KEY` | e-mails (si provider) | si provider | `change_me` | **oui** | oui | envoi KO si provider choisi |
| `FILE_STORAGE_DRIVER` | KYC | non | `local` / `azure` | non | oui | défaut `local` (éphémère) |
| `AZURE_STORAGE_CONNECTION_STRING` | KYC (si azure) | si azure | `change_me` | **oui** | oui | KYC KO si `azure` |
| `AZURE_STORAGE_CONTAINER_NAME` | KYC (si azure) | si azure | `coligo-private` | non | oui | idem |
| `ENABLE_RETENTION_MAINTENANCE` | rétention KYC | non | `false` | non | oui | pas de purge auto (OK) |
| `OPENAI_API_KEY` | module IA | non | *(vide = dégradé)* | **oui** | non→**ajoutée** | IA en mode `missing_openai_api_key` |
| `OPENAI_MODEL` / `_SUPPORT_MODEL` / `_MODERATION_MODEL` | IA | non | `gpt-4.1-mini` | non | non→**ajoutée** | défaut `gpt-4.1-mini` |
| `OPENAI_REQUEST_TIMEOUT_MS` | IA | non | `30000` | non | non→**ajoutée** | défaut 30000 |
| `SWAGGER_ENABLED` | main.ts (prod) | non | `false` | non | non→**ajoutée** | Swagger off en prod par défaut (§4) |
| `NEXT_PUBLIC_API_URL` | web + admin | **oui** | `https://api-staging…/api/v1` | non | oui | fallback `localhost:4000` (staging cassé) |
| `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` | — (déclaré, **non lu**) | non | `pk.…` | oui | oui | aucun (aucune carte web) |

> **Secrets** : ne jamais afficher/committer les vraies valeurs. Injecter via le
> gestionnaire de secrets de la plateforme, pas dans un fichier versionné.

**Variables déclarées mais non lues** (à ignorer ou nettoyer plus tard, hors
périmètre) : `JWT_REFRESH_SECRET`, `PUBLIC_ADMIN_APP_URL`,
`STRIPE_CONNECT_CLIENT_ID`, `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN`.

## 4. CORS & sécurité HTTP (`main.ts`)

| Contrôle | État | Note |
|---|---|---|
| CORS configurable | ✅ `CORS_ORIGINS` (CSV) | web + admin staging à lister |
| **CORS strict** | ✅ **durci PHASE 60** | `CORS_ORIGINS` désormais **obligatoire** aussi en `staging`/`preproduction` (avant : production seule → staging retombait silencieusement sur localhost) |
| Localhost dev conservé | ✅ | fallback uniquement hors env strict |
| Wildcard `*` | ✅ absent | origine validée par callback |
| `credentials: true` | ✅ | cohérent (pas de `*`) |
| Helmet | ✅ présent | `contentSecurityPolicy: false` (API JSON) — acceptable, à durcir si UI servie par l'API |
| Rate limiting | ✅ ThrottlerGuard global | 100 req / 60 s ; webhook Stripe en `SkipThrottle` (correct) |
| Validation | ✅ `whitelist` + `forbidNonWhitelisted` | voir risque §9 (5 endpoints à `type`) |
| Raw body Stripe | ✅ `rawBody: true` | **intact** — webhook non impacté |
| Préfixe API | ✅ `/api/v1` | |
| Fuite de secrets dans erreurs | ✅ défaut Nest | pas de filtre custom ; Nest renvoie 500 générique sans stack en prod |
| **Swagger** | ✅ **durci PHASE 60** | `/api/docs` **désactivé en production** sauf `SWAGGER_ENABLED=true`. Reste actif en staging (interne). |

## 5. Stripe staging

**Aucune régression PHASE 58** : webhook ne crée pas de payout, release séparé,
fallback `confirm-checkout-session` intact, aucune `sk_live`.

**Endpoint webhook staging :** `https://api-staging.coligo.example/api/v1/payments/webhook`

**Events à cocher dans le Dashboard Stripe (test) :**
`checkout.session.completed`, `checkout.session.async_payment_succeeded`,
`checkout.session.async_payment_failed`, `payment_intent.payment_failed`.

**Commandes (test local avant staging) :**
```bash
# Secret du webhook local (n'écrit rien dans .env) :
stripe listen --print-secret --api-key sk_test_...     # => whsec_...
# Forward vers le backend local :
stripe listen --api-key sk_test_... \
  --forward-to localhost:4000/api/v1/payments/webhook
# Event orphelin (garde-fou) => 200 ignored :
stripe trigger checkout.session.completed --api-key sk_test_...
```
**En staging :** créer le endpoint dans le Dashboard → copier son `whsec_` dans
`STRIPE_WEBHOOK_SECRET`. Renseigner `STRIPE_WEB_APP_URL` / `PUBLIC_WEB_APP_URL`
(URL staging réelle) pour les retours `success_url`/`cancel_url`.

## 6. Base de données / migrations

- `synchronize: process.env.NODE_ENV !== 'production'` → **en staging,
  `synchronize = TRUE`** : TypeORM aligne le schéma automatiquement au démarrage.
- **Migrations : absentes** (aucune architecture de migration en place).

**Stratégie recommandée (MVP) — non appliquée ici (règles 20-21) :**
1. **Staging initial contrôlé** : `synchronize:true` acceptable tant que la base
   est jetable et **sans données critiques**. **Backup avant chaque redéploiement.**
2. **Avant production** : introduire des migrations TypeORM et passer
   `synchronize:false` (décision + première migration = baseline du schéma).
3. Ne jamais activer `synchronize:false` sans migration baseline (sinon schéma
   vide). Ne pas générer de migration destructive.

## 7. URLs web / admin

| App | Base URL API | Config | État |
|---|---|---|---|
| web | `NEXT_PUBLIC_API_URL` ?? `localhost:4000/api/v1` | build-time | ✅ configurable |
| admin | `NEXT_PUBLIC_API_URL` ?? `localhost:4000/api/v1` | build-time | ✅ configurable |

- **Retours paiement web** : `/bookings?payment=success|cancelled` (défaut
  validé) ; route dédiée `/payments/success` également présente.
- **Aucun `localhost` dur bloquant** : les seules occurrences sont des
  **fallbacks** surchargés par `NEXT_PUBLIC_API_URL`.
- **Corrigé PHASE 60** : le badge « Serveur API » de l'admin affichait
  `localhost:4000` **en dur** → dérive désormais de `NEXT_PUBLIC_API_URL`
  (`AdminLayout.tsx`).
- `NEXT_PUBLIC_API_URL` est **build-time** (Next.js) : à définir **avant le
  build** des images web et admin, pas seulement au runtime.

## 8. Sécurité — synthèse

✅ CORS strict staging · ✅ Helmet · ✅ rate limiting · ✅ raw body Stripe · ✅
validation whitelist · ✅ Swagger fermé en prod · ✅ pas de secret en clair ·
✅ webhook signé vérifié. À surveiller : CSP désactivée, 5 endpoints à corps
non validé (§9).

## 9. Risques restants (classés)

| # | Risque | Classe |
|---|---|---|
| 1 | `synchronize:true` en staging, **pas de migrations** | **bloquant production** / non bloquant staging initial |
| 2 | Stockage KYC `local` = éphémère en conteneur | bloquant staging **si** persistance KYC requise ; sinon non bloquant MVP |
| 3 | E-mails en mode `console` (aucun envoi) | non bloquant MVP (à activer avant vrais utilisateurs) |
| 4 | 5 endpoints à corps typé `type` au lieu d'une classe DTO | à traiter avant Flutter (contrat mobile) |
| 5 | Erreurs Stripe brutes possibles côté client | à traiter avant production |
| 6 | Vérification e-mail **soft** (login non bloqué) | décision produit — non bloquant MVP |
| 7 | JWT access 7 j (pas d'expiration courte) | à traiter avant production |
| 8 | CSP désactivée (Helmet) | non bloquant (API JSON) |
| 9 | Monitoring / logs centralisés / sauvegardes DB absents | bloquant production |
| 10 | 7 comptes `@test.com` (juin) conservés (hors périmètre PHASE 59) | non bloquant — décision de nettoyage séparée |
| 11 | Table-anomalie vide `"{table}"` (résidu `synchronize`) | non bloquant |
| 12 | Fichiers `*.backup*` dans `apps/web/src` (cruft) | non bloquant — nettoyage cosmétique |
| 13 | Vars déclarées non lues (§3) | non bloquant (trompeur) |

## 10. Checklist de mise en staging

- [ ] Postgres staging provisionné (+ SSL) ; `DATABASE_URL` renseigné.
- [ ] `JWT_ACCESS_SECRET` fort généré.
- [ ] `CORS_ORIGINS` = URLs web + admin staging (**sinon backend ne démarre pas**).
- [ ] `PUBLIC_WEB_APP_URL` + `STRIPE_WEB_APP_URL` = URL web staging.
- [ ] `NEXT_PUBLIC_API_URL` (web **et** admin) = `…/api/v1` **avant le build**.
- [ ] Stripe **test** : `STRIPE_SECRET_KEY` + endpoint webhook staging + `STRIPE_WEBHOOK_SECRET` + events cochés.
- [ ] Décision stockage KYC (`local` vs `azure`) + secrets si `azure`.
- [ ] Décision e-mails (`console` vs provider) + clé si provider.
- [ ] **Backup DB** avant tout redéploiement (synchronize actif).
- [ ] `SWAGGER_ENABLED` décidé (laisser off en prod).
- [ ] Vérifier `NODE_ENV=staging`.
- [ ] Smoke test : health 200, login, paiement test, retour `success`.
- [ ] **Aucune `sk_live`** dans l'environnement.

> 📘 **Déploiement (PHASE 63)** : procédure exacte dans
> [`staging-deployment-runbook.md`](./staging-deployment-runbook.md), smoke tests
> dans [`staging-smoke-tests.md`](./staging-smoke-tests.md), et validation d'env
> via `scripts/deployment/check-staging-env.ps1`.

## 11. Ordre recommandé avant Flutter

1. Déployer staging avec cette checklist.
2. Smoke test complet du cycle paiement en staging (webhook réel Dashboard).
3. Traiter les risques « à traiter avant Flutter » (§9 #4 — DTO endpoints).
4. Figer le contrat mobile ([`../mobile/mobile-api-contract.md`](../mobile/mobile-api-contract.md)).
5. **Puis** démarrer Flutter.

## 12. Commandes de validation

```bash
# Builds
pnpm --filter @coligo/backend-api build
pnpm --filter @coligo/web build
pnpm --filter @coligo/admin build

# Health (backend démarré)
curl -s http://localhost:4000/api/v1/health

# CORS strict (doit ÉCHOUER si CORS_ORIGINS vide en staging) :
NODE_ENV=staging CORS_ORIGINS= node apps/backend/api/dist/main.js   # => throw attendu
```

---

## Statut

✅ **PHASE 60 validée.** Staging préparé (variables documentées,
`.env.staging.example`, CORS strict, Swagger durci, badge admin corrigé), bloc
paiement intact, builds verts. **Pas de déploiement, pas de Flutter, pas de
live.** Restent des décisions d'infrastructure (§9) avant production.
