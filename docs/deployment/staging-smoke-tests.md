# ColiGo — Smoke tests STAGING (PHASE 63)

> À exécuter **après** le déploiement staging (voir
> [`staging-deployment-runbook.md`](./staging-deployment-runbook.md)).
> Remplacer `api-staging.coligo.example` / `staging.coligo.example` /
> `admin-staging.coligo.example` par les domaines réels.
> **Staging = Stripe TEST.** Utiliser la carte de test `4242 4242 4242 4242`.

Légende : ⬜ à faire · ✅ OK · ❌ échec (voir §Erreurs du runbook).

---

## 1. Backend API

| # | Test | Attendu | État |
|---|---|---|---|
| 1.1 | `GET /api/v1/health` | 200 `{status:"ok", environment:"staging"}` | ⬜ |
| 1.2 | CORS depuis le web staging (requête navigateur) | autorisé (origine listée) | ⬜ |
| 1.3 | CORS depuis une origine non listée | **bloqué** | ⬜ |
| 1.4 | `POST /api/v1/auth/register` (compte test) | 201 + user | ⬜ |
| 1.5 | `POST /api/v1/auth/login` | 200/201 + tokens | ⬜ |
| 1.6 | `POST /api/v1/auth/refresh` (rotation) | 200 nouveau token | ⬜ |
| 1.7 | `POST /api/v1/auth/logout` | 200/204 ; refresh révoqué | ⬜ |
| 1.8 | Endpoint protégé **sans** token (`GET /api/v1/payments`) | **401** | ⬜ |
| 1.9 | Login admin (compte staging §12 runbook) | 200 + rôle admin | ⬜ |
| 1.10 | Swagger `/api/docs` | présent si `SWAGGER_ENABLED`≠off (staging OK) | ⬜ |

```bash
curl -s https://api-staging.coligo.example/api/v1/health
# 401 attendu :
curl -s -o /dev/null -w "%{http_code}\n" https://api-staging.coligo.example/api/v1/payments
```

## 2. Web utilisateur

| # | Test | Attendu | État |
|---|---|---|---|
| 2.1 | Page d'accueil `/` | charge, pas d'erreur console API | ⬜ |
| 2.2 | `/login` | connexion OK | ⬜ |
| 2.3 | `/register` | création OK | ⬜ |
| 2.4 | `/dashboard` | données chargées (API joignable) | ⬜ |
| 2.5 | Flux booking **sans paiement** (créer colis/trajet, matcher, réserver) | booking `pending`/`accepted` | ⬜ |
| 2.6 | `/payments/success` (accès direct) | page rendue proprement | ⬜ |
| 2.7 | `/payments/cancel` ou `/bookings?payment=cancelled` | page rendue proprement | ⬜ |

## 3. Admin

| # | Test | Attendu | État |
|---|---|---|---|
| 3.1 | Login admin | accès accordé | ⬜ |
| 3.2 | Badge « Serveur API » (topbar) | affiche l'hôte api-staging (PHASE 60) | ⬜ |
| 3.3 | `/users` | liste chargée | ⬜ |
| 3.4 | `/payments` | liste chargée | ⬜ |
| 3.5 | `/payouts` | liste chargée | ⬜ |
| 3.6 | `/disputes` | liste chargée | ⬜ |
| 3.7 | `/support` | liste chargée | ⬜ |
| 3.8 | `/audit-logs` | liste chargée | ⬜ |

## 4. Stripe test (cycle paiement complet)

| # | Test | Attendu | État |
|---|---|---|---|
| 4.1 | Initier un paiement sur un booking `accepted` | session Checkout créée (URL) | ⬜ |
| 4.2 | Payer avec `4242 4242 4242 4242` | redirection succès | ⬜ |
| 4.3 | **Webhook Dashboard** (`checkout.session.completed`) | livré, **200** | ⬜ |
| 4.4 | Booking / paiement | `paid` (`confirmedBy: stripe_webhook`) | ⬜ |
| 4.5 | Fallback `confirm-checkout-session` | idempotent (`paid:true`, pas de double) | ⬜ |
| 4.6 | Refund test (complet) | `refunded`, capacité trajet restaurée | ⬜ |
| 4.7 | Release + payout interne | `PAYABLE→PROCESSING→PAID`, wallet cohérent | ⬜ |
| 4.8 | Refund partiel (litige) | part voyageur réduite (BUG-12, PHASE 57) | ⬜ |
| 4.9 | Logs backend pendant les tests | **aucune** erreur Stripe brute (PHASE 62) | ⬜ |

> Ces flux sont déjà validés runtime en local (PHASES 56-58) ; le smoke test
> staging **reconfirme** avec le webhook public réel du Dashboard.

## 5. Sécurité

| # | Test | Attendu | État |
|---|---|---|---|
| 5.1 | `STRIPE_SECRET_KEY` | `sk_test_…`, **jamais** `sk_live` | ⬜ |
| 5.2 | Provoquer une erreur Stripe (sessionId bidon) | message **générique** (PHASE 62), pas de `No such…`/`pi_`/`cs_` | ⬜ |
| 5.3 | `CORS_ORIGINS` | pas de wildcard `*` | ⬜ |
| 5.4 | Swagger en prod (si applicable) | fermé sauf `SWAGGER_ENABLED=true` | ⬜ |
| 5.5 | Réponses API / health | aucun secret, aucune stack, aucun `whsec_`/`sk_` | ⬜ |
| 5.6 | `check-staging-env.ps1` | exit 0 | ⬜ |

## 6. Nettoyage post-smoke

- Supprimer les **comptes/bookings de test** créés (base staging jetable) pour
  garder l'environnement propre — cf. pattern de purge PHASE 59.
- Conserver les **preuves** (captures, logs webhook) dans le dossier QA.
