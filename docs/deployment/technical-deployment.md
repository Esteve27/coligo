# ColiGo — Déploiement technique

> **Le projet n'est pas encore déployé.** Ce document prépare le déploiement :
> il décrit l'architecture cible, la vérification locale, une approche Azure
> recommandée et une checklist de mise en production. Les mentions
> « à configurer » / « à vérifier » signalent ce qui n'est pas encore fait.
>
> **Aucun secret réel ne figure ici ni dans `.env.example`** : uniquement des
> placeholders.

---

## A. Architecture cible

| Composant | Rôle | Techno | Hébergement recommandé |
|---|---|---|---|
| Backend API | API REST, logique métier | NestJS (Node) | Azure App Service ou Container Apps |
| Web utilisateur | Front expéditeur / voyageur | Next.js | Azure Static Web App ou App Service Node |
| Admin | Back-office | Next.js | App Service Node (accès restreint) |
| Base de données | Données applicatives | PostgreSQL 16 | Azure Database for PostgreSQL |
| Stockage fichiers | Documents KYC privés | Local (dev) / Azure Blob privé (prod) | Azure Blob Storage (conteneur privé) |
| Emails | Transactionnels | `console` (dev) / Resend ou Brevo (prod) | Fournisseur SaaS |
| Paiements | Checkout, remboursements | Stripe | Stripe (test → live) |
| Cartes | Géo / affichage | Mapbox | Token public côté frontend |
| IA | Modération messages, support | OpenAI | OpenAI API (optionnel) |

**Points structurants du backend (déjà en place) :**
- Préfixe global d'API : **`/api/v1`**. L'API est donc à `https://<api>/api/v1/...`.
- Sonde de santé : **`GET /api/v1/health`** (status, service, environment, timestamp — aucun secret).
- CORS strict : `CORS_ORIGINS` **obligatoire en production** (le démarrage échoue sinon).
- `helmet` activé.
- HTTPS : à terminer au niveau de la plateforme d'hébergement (App Service gère TLS).

---

## B. Déploiement local de vérification

```bash
# 1. Dépendances (monorepo pnpm)
pnpm install

# 2. Base PostgreSQL de dev (Docker facultatif — sinon PostgreSQL local)
docker compose up -d postgres      # démarre uniquement la base

# 3. Variables d'environnement
cp .env.example .env               # puis renseigner les valeurs

# 4. Builds
pnpm --filter @coligo/backend-api build
pnpm --filter @coligo/web build
pnpm --filter @coligo/admin build

# 5. Démarrage
pnpm dev:api                       # ou, après build : node apps/backend/api/dist/main.js
pnpm dev:web
pnpm dev:admin

# 6. Vérifier la santé
curl http://localhost:4000/api/v1/health
```

> **Attention à `NEXT_PUBLIC_API_URL`** : elle doit inclure le préfixe `/api/v1`
> (ex. `http://localhost:4000/api/v1`). Sans lui, tous les appels front tombent
> en 404. Le `.env.example` est déjà correct.

Docker n'est **pas requis** : `docker-compose.yml` ne fournit que la base
PostgreSQL de développement. Il n'existe pas de Dockerfile applicatif validé —
la conteneurisation des apps reste **à préparer** (voir limites).

---

## C. Déploiement production recommandé (Azure — à configurer)

Aucune ressource Azure n'est créée par ce document ; ce sont des recommandations.

1. **Base** — Azure Database for PostgreSQL Flexible Server. Récupérer la
   `DATABASE_URL`. Activer SSL (ajouter `?sslmode=require` si la plateforme
   l'exige — **à vérifier**, la config TypeORM n'impose pas SSL aujourd'hui).
2. **Backend** — Azure App Service (Node) ou Container Apps. Build `pnpm --filter
   @coligo/backend-api build`, démarrage `pnpm --filter @coligo/backend-api
   start:prod` (= `node dist/main.js`). Renseigner toutes les variables backend.
3. **Web / Admin** — App Service Node ou Static Web App. Définir
   `NEXT_PUBLIC_API_URL` = URL publique de l'API **avec `/api/v1`**. Restreindre
   l'accès à l'admin (IP, auth de plateforme — **à configurer**).
4. **Stockage KYC** — Azure Blob Storage, **conteneur privé** (aucun accès
   anonyme). `FILE_STORAGE_DRIVER=azure`, `AZURE_STORAGE_CONNECTION_STRING`,
   `AZURE_STORAGE_CONTAINER_NAME`. Installer le SDK : `pnpm --filter
   @coligo/backend-api add @azure/storage-blob` (non installé aujourd'hui).
5. **HTTPS / CORS** — TLS géré par la plateforme ; `CORS_ORIGINS` = domaines web
   et admin exacts, rien de plus large.
6. **Logs / sauvegardes** — activer les logs de plateforme (sans secrets),
   configurer les sauvegardes automatiques PostgreSQL et une rétention.

---

## D. Checklist de mise en production

- [ ] `NODE_ENV=production`
- [ ] `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` forts et distincts
- [ ] `DATABASE_URL` production (SSL vérifié)
- [ ] `CORS_ORIGINS` strict (web + admin uniquement)
- [ ] HTTPS actif sur toutes les apps
- [ ] **Migration production appliquée** (voir section F — `synchronize` est OFF en prod)
- [ ] Stripe en **clés de test** validées avant de passer en live
- [ ] `STRIPE_WEBHOOK_SECRET` configuré, webhook Stripe branché
- [ ] Stockage KYC privé (`FILE_STORAGE_DRIVER=azure`, conteneur privé, SDK installé)
- [ ] Emails réels configurés (`EMAIL_PROVIDER=resend|brevo` + clé) — sinon mode console
- [ ] OpenAI configuré, ou fonctions IA acceptées comme dégradées si absente
- [ ] Mapbox : token public côté frontend uniquement
- [ ] `ENABLE_RETENTION_MAINTENANCE=false` (suppression réelle désactivée par défaut)
- [ ] Sauvegardes PostgreSQL + monitoring + alerting
- [ ] Compte admin initial créé
- [ ] Checklist QA manuelle exécutée (`docs/qa/critical-paths.md`)

---

## E. Sécurité production (état actuel)

| Contrôle | État |
|---|---|
| CORS strict, requis en prod | ✅ en place (`main.ts`) |
| `helmet` | ✅ en place |
| JWT secrets obligatoires | ✅ requis |
| Aucun secret côté frontend | ✅ (seuls les `NEXT_PUBLIC_*` publics) |
| Aucun `storagePath` exposé | ✅ (projections KYC/stockage) |
| Fichiers KYC jamais publics | ✅ (local privé / conteneur Azure privé) |
| Emails console = aucun envoi réel | ✅ (statut `SKIPPED`) |
| Séparation Stripe test / live | ⚠️ à opérer au lancement |
| Suppression rétention désactivée par défaut | ✅ (`ENABLE_RETENTION_MAINTENANCE`) |
| Logs sans secrets | ✅ (vérifié dans les lots précédents) |

---

## F. PostgreSQL / migrations

- Connexion via `DATABASE_URL`, `autoLoadEntities: true`.
- **`synchronize` est activé hors production, désactivé en production**
  (`synchronize: process.env.NODE_ENV !== 'production'` dans `app.module.ts`).
- **Conséquence critique** : en production, le schéma n'est **pas** synchronisé
  automatiquement. Les champs/enums ajoutés récemment nécessitent une migration
  manuelle avant le premier démarrage prod :
  - `kyc_files.storageProvider` (LOT 47-1, colonne nullable) ;
  - `AuditAction` : valeurs `kyc_file_retention_cleanup`, `kyc_file_deleted` (LOT 47-2) ;
  - `AuditTargetType` : valeur `kyc_file` (LOT 47-2).
- Le projet **n'a pas encore de système de migrations TypeORM**. Il faudra en
  mettre un en place (ou appliquer ces `ALTER TABLE` / `ALTER TYPE` à la main)
  avant la production. **À préparer.**

---

## G. Emails / Stripe / OpenAI / Mapbox

- **Emails** — sans `EMAIL_PROVIDER`, mode `console` : rien n'est envoyé, les
  logs sont marqués `SKIPPED`. En prod, définir `EMAIL_PROVIDER=resend` (ou
  `brevo`) + la clé + `EMAIL_FROM`.
- **Stripe** — clés `sk_test_...` en dev. `STRIPE_WEBHOOK_SECRET` obligatoire
  pour traiter les webhooks. **Aucun paiement live** avant validation complète
  de la checklist.
- **OpenAI** — `OPENAI_API_KEY` requise si la modération de messages / le support
  IA sont activés. Absente, ces fonctions doivent dégrader proprement.
- **Mapbox** — token **public** exposé côté frontend (`NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN`) ;
  ne jamais y mettre un secret serveur.

---

## H. Procédure de lancement technique

1. **Préparer les variables** — renseigner `.env` (backend) et les `NEXT_PUBLIC_*`
   (web/admin) depuis `.env.example`, sans secret dans le dépôt.
2. **Installer** — `pnpm install`.
3. **Vérifier PostgreSQL** — base accessible, `DATABASE_URL` correcte, SSL si requis.
4. **Builder** — backend, web, admin.
5. **Appliquer la migration** — colonnes/enums de la section F.
6. **Lancer le backend** — `start:prod` (`node dist/main.js`).
7. **Lancer web / admin**.
8. **Tester `/api/v1/health`** — doit renvoyer `status: ok`.
9. **Exécuter la checklist QA** — `docs/qa/critical-paths.md`.
10. **Passer Stripe en live** — seulement après validation.
11. **Activer les emails réels** — `EMAIL_PROVIDER` + clé.
12. **Activer le stockage Azure privé** — SDK installé, conteneur privé, variables.
13. **Sauvegardes & monitoring** — planifiés et vérifiés.

---

## I. Limites restantes (à ne pas masquer)

- **Pas encore déployé** : ce document est une préparation.
- **Compilation non vérifiée dans ce lot** (build non lancé) : à confirmer avant tout déploiement.
- **Docker applicatif non fourni ni testé** : seul un `docker-compose` PostgreSQL de dev existe.
- **Système de migrations absent** : les changements de schéma récents devront
  être appliqués manuellement en production.
- **SDK Azure non installé** : à ajouter pour activer le driver `azure`.
- **SSL PostgreSQL non forcé** dans la config TypeORM : à vérifier selon l'hébergeur.
- **Stripe live et emails réels** : à activer plus tard, après validation.
- **Aucune couverture de tests automatisés** : validation via checklist QA manuelle.
