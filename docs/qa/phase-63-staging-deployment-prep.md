# ColiGo — PHASE 63 : préparation du déploiement staging réel

**Date :** 2026-07-18
**Nature :** préparation **documentaire + outillage** du déploiement staging.
**Aucun déploiement, aucune ressource cloud, aucun secret réel, aucun code métier
modifié.**
**Builds :** backend ✅ · web ✅ · admin ✅.

> Passage de « staging prêt sur papier » (PHASE 60) à « déploiement staging
> réellement préparé » : architecture, runbook, smoke tests, script de
> vérification, rollback, points bloquants.

---

## 1. Audit de l'état staging (composants)

| Composant | État actuel | Prêt staging | Correction nécessaire | Bloquant |
|---|---|:--:|:--:|---|
| Backend API | NestJS `/api/v1`, CORS strict, helmet, throttler, ValidationPipe | ✅ | non | — |
| Web utilisateur | Next.js, `NEXT_PUBLIC_API_URL` configurable | ✅ | non | — |
| Admin | Next.js, même API URL, badge dérivé (PHASE 60) | ✅ | non | — |
| PostgreSQL staging | via `DATABASE_URL`, `synchronize:true` (staging) | ✅ (initial) | non | non (⚠️ prod : migrations) |
| Stripe test | `sk_test_` **imposé par le code** (refus sinon) | ✅ | non | — |
| Webhook Stripe public | endpoint `/payments/webhook` prêt, signature vérifiée (P58) | ✅ | non (config Dashboard) | non |
| Email | mode `console` par défaut (aucun envoi) | ⚠️ | selon besoin | non (MVP) |
| Stockage KYC | `local` (éphémère en conteneur) | ⚠️ | `azure` si persistance | non (sauf si KYC requis) |
| OpenAI | optionnel, dégradé si absent | ✅ | non | — |
| Mapbox | déclaré, **non lu** | ✅ | non | — |
| CORS | strict, obligatoire en staging (PHASE 60) | ✅ | non | — |
| JWT | `JWT_ACCESS_SECRET` requis ; access 7 j | ✅ | non | non (prod : raccourcir) |
| Logs | logs plateforme + logs Stripe contrôlés (PHASE 62) | ✅ | non | non |
| Monitoring | absent | ❌ | à ajouter | non (staging) / oui (prod) |
| Backups | à activer (plateforme) | ⚠️ | avant chaque déploiement | non (recommandé) |
| Compte admin staging | pas de seed dédié (register + `UPDATE role`) | ⚠️ | procédure documentée (runbook §12) | non |

## 2. Ce qui a été préparé

- **Architecture staging cible** documentée (runbook §4).
- **Runbook de déploiement** en 16 sections : `staging-deployment-runbook.md`.
- **Smoke tests** staging : `staging-smoke-tests.md` (backend, web, admin, Stripe,
  sécurité, nettoyage).
- **Script de vérification** non destructif : `scripts/deployment/check-staging-env.ps1`.
- **Rollback** documenté (runbook §14).
- **Points bloquants** reclassés (preproduction-checklist.md).

## 3. Ce qui n'a PAS été fait (volontairement)

- Aucun déploiement Azure, aucune ressource cloud créée.
- Aucune clé/secret réel écrit (que des placeholders).
- Aucun paiement Stripe, aucune donnée QA créée.
- Aucun changement de logique paiement/payout/refund/pricing/KYC/matching.
- `.env.staging.example` **non modifié** : déjà complet et à jour (PHASE 60,
  couvre toutes les variables réellement lues).

## 4. Fichiers créés / modifiés

**Créés :**
- `docs/deployment/staging-deployment-runbook.md`
- `docs/deployment/staging-smoke-tests.md`
- `docs/qa/phase-63-staging-deployment-prep.md`
- `scripts/deployment/check-staging-env.ps1` (UTF-8 **avec BOM** pour Windows
  PowerShell 5.1)

**Modifiés :**
- `docs/deployment/preproduction-checklist.md`
- `docs/deployment/staging-readiness.md` (lien runbook)
- `docs/qa/manual-qa-run.md`

## 5. Script `check-staging-env.ps1` — preuve d'exécution

Lecture seule, ne contacte ni Azure ni Stripe, masque les secrets.

- **Env volontairement mauvais** (sk_live, `CORS_ORIGINS` vide, localhost,
  `NEXT_PUBLIC_API_URL` sans `/api/v1`, `whsec_change_me`) → **8 erreurs
  détectées, exit 1** ; secrets masqués (`sk_l****ey`, `abc1****ue`).
- **Env valide** (sk_test_, https, 2 origines CORS, `/api/v1`) → **0 erreur,
  exit 0**, « environnement staging valide ».

## 6. Architecture cible (résumé)

```
staging.coligo.example (web) + admin-staging.coligo.example (admin, restreint)
        └─▶ api-staging.coligo.example/api/v1 (backend NestJS)
              ├─ PostgreSQL Flexible (SSL)      ├─ Stripe TEST + webhook
              ├─ Azure Blob privé (KYC)         └─ OpenAI/Emails (optionnels)
```

## 7. Prérequis (résumé)

Builds verts · `.env.staging` validé par le script · PostgreSQL provisionné ·
Stripe test + endpoint webhook · domaines/TLS · `CORS_ORIGINS` renseigné ·
décision stockage KYC (`local`/`azure`) et e-mails (`console`/provider).

## 8. Risques restants (classés)

**Bloquant production (pas staging initial) :**
- Migrations DB absentes (`synchronize:true`) — OK en staging jetable, **KO en
  prod** (schéma non synchronisé ; ALTER manuels documentés dans
  `technical-deployment.md` §F).
- Monitoring / alerting / backups automatiques absents.

**Bloquant staging *si* la fonction est requise :**
- Stockage KYC `local` = éphémère en conteneur → `azure` pour persistance.

**Non bloquant MVP :** e-mails `console`, email verification soft, JWT 7 j, CSP
off, comptes `@test.com` de juin, table-anomalie `"{table}"`, fichiers `*.backup*`
web, vars déclarées non lues.

**À traiter avant Flutter :** figer le contrat mobile (déjà clarifié P61-62) +
exécuter les smoke tests staging.

## 9. Impact mobile

Aucun changement de contrat. Le runbook confirme les URLs staging et le schéma
deep link (`MOBILE_APP_SCHEME=coligo`) déjà documentés dans
`mobile-api-contract.md`.

## 10. Statut

✅ **PHASE 63 validée.** Déploiement staging **réellement préparé** (architecture,
runbook, smoke tests, script de vérification testé, rollback, points bloquants),
sans aucun déploiement ni ressource cloud. Bloc paiement/webhook intact, builds
verts. Prête pour un déploiement staging **sur décision explicite**.
