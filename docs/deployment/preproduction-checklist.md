# ColiGo — Checklist de pré-production

**Dernière mise à jour :** 2026-07-19 (PHASE 64-G)
**Statut global :** ❌ **NON production-ready** — voir bloquants ci-dessous.
**Staging : ✅ préparé** (déploiement sur décision explicite).
**Détails :** [`../qa/phase-53-preproduction-cleanup.md`](../qa/phase-53-preproduction-cleanup.md)
· Purge QA : [`../qa/phase-59-qa-purge.md`](../qa/phase-59-qa-purge.md)
· **Staging : [`staging-readiness.md`](./staging-readiness.md)** (PHASE 60)
· **Runbook : [`staging-deployment-runbook.md`](./staging-deployment-runbook.md)** ·
**Smoke tests : [`staging-smoke-tests.md`](./staging-smoke-tests.md)** (PHASE 63)

> Cette checklist reflète l'état **réellement vérifié** au runtime. Une case n'est
> cochée que si la fonction a été exercée, pas seulement lue dans le code.

---

## 🔴 Bloquants production (à lever avant toute mise en ligne)

- [x] **Webhook Stripe** — ✅ **validé runtime PHASE 58** (Stripe CLI v1.42.14) :
      paiement ColiGo marqué `paid` **par le webhook seul** (`confirmedBy:
      stripe_webhook`, `simulation: false`), signature vérifiée, idempotent,
      events orphelins → 200 ignored. Détail :
      `../qa/phase-58-stripe-webhook-runtime.md`.
      **Reste production :** configurer `STRIPE_WEBHOOK_SECRET` + endpoint public
      réels du dashboard Stripe.
- [x] **Suppression de compte** (route + anonymisation RGPD) — ✅ **livré PHASE 55**
      (`DELETE /users/me`, soft delete, données financières conservées).
- [x] **Mot de passe oublié** (reset) — ✅ **livré PHASE 55**
      (`/auth/forgot-password` + `/auth/reset-password`, anti-énumération).
- [~] **Vérification d'email** — ✅ mécanisme livré (**soft**, login non bloqué).
      Reste à décider le **hard enforcement** (décision produit).
- [ ] **i18n cohérent** (PHASE 54). FR/EN mélangés aujourd'hui.
- [x] **Compte admin QA supprimé** (`qa-admin-phase50@coligo.test`) — ✅ **PHASE 59**.
      Vérifié FK-safe (agissait uniquement sur des données QA). Admin réel restant :
      `cosgbet@gmail.com`.
- [x] **`success_url` / `cancel_url` configurables** — ✅ **PHASE 56** :
      `STRIPE_CHECKOUT_SUCCESS_PATH` / `_CANCEL_PATH` + `MOBILE_APP_SCHEME`.
      Web par défaut inchangé ; deep link mobile `coligo://` prêt.
      Reste : renseigner `STRIPE_WEB_APP_URL` réel en staging/prod.
- [ ] **Décision payout** (D-B) : `manual_external` assumé, ou Stripe Connect.

## 🟠 Important (avant volume réel)

- [x] **BUG-12** — ✅ **corrigé + validé runtime PHASE 57** : le partial refund
      réduit la part voyageur (payment + booking), payout au release réduit,
      aucun déficit. Détail : `../qa/phase-57-bug12-partial-refund-payout.md`.
- [x] **Refresh token** — ✅ **livré PHASE 55** (rotation, hashé, 30 j).
      Reste : raccourcir le JWT access (7 j) + intercepteur (décision D-E).
- [x] **Endpoints à corps non validé** — ✅ **PHASE 61** : **7** endpoints (le
      compte réel, pas 5) migrés vers des DTO class-validator (ai, bookings,
      payments). `create-checkout-session` : `bookingId` uuid → 400 propre (était
      500). Détail : `../qa/phase-61-dto-validation.md`.
- [x] **Erreurs Stripe brutes** — ✅ **PHASE 62** : 5 appels Stripe encapsulés
      (helper `failStripe`), messages utilisateur génériques (400 input / 503
      indispo), logs techniques (`type`/`code`/`status`/`requestId`) conservés
      **côté serveur uniquement** ; garde front web/admin. Détail :
      `../qa/phase-62-stripe-error-masking.md`.
- [x] **Purge des données QA** — ✅ **PHASE 59** : 17 comptes `@coligo.test` +
      dépendances supprimés (transaction FK-safe, backup préalable), fichiers KYC
      QA effacés du disque. **0** `@coligo.test` restant, aucun paiement live
      touché, comptes réels intacts. Détail : `../qa/phase-59-qa-purge.md`.
- [ ] Nettoyage code mort (4 contrôleurs stubs) + 17 `.backup*`.

## ✅ Déjà validé (runtime réel — phases 50 à 52)

- [x] Auth 3 rôles ; aucune escalade admin ; `passwordHash` jamais exposé.
- [x] KYC complet (magic bytes, cloisonnement propriétaire/tiers/admin).
- [x] Trajets / colis / matching ; verrou de capacité (test de concurrence).
- [x] **Paiement Stripe test réel** (`simulation: false`, PaymentIntent réel).
- [x] Livraison → release → payout `PAYABLE → PROCESSING → PAID`.
- [x] Wallet cohérent après payout (BUG-11 corrigé).
- [x] Refund complet + partial refund + litiges financiers, **sans sur-remboursement**.
- [x] Garde-fous financiers (double refund, release sans livraison, etc.).
- [x] Emails `console` → `skipped`, aucun envoi réel.

---

## Configuration à vérifier avant déploiement

| Variable | Local | Staging/Prod | Note |
|---|---|---|---|
| `STRIPE_SECRET_KEY` | `sk_test_` ✅ | `sk_live_` | **Jamais de live en test** |
| `STRIPE_WEBHOOK_SECRET` | test | prod | Requis pour le webhook (D-D) |
| `STRIPE_WEB_APP_URL` | `localhost:3000` | URL réelle | Détermine `success_url` (P-8) |
| `DATABASE_URL` | `coligo:coligo_password` (compose) ou `postgres:postgres` (local) | prod SSL | `.env.example` cohérent avec compose ; `.env` local diverge |
| `EMAIL_PROVIDER` | `console` | `resend`/`brevo` | `console` = aucun envoi |
| `FILE_STORAGE_DRIVER` | `local` | `azure` | **SDK `@azure/storage-blob` non installé** (chargement paresseux) |
| `CORS_ORIGINS` | défaut dev | **requis** en prod **et staging** | `main.ts` lève une erreur si absent en `production`/`staging`/`preproduction` (durci PHASE 60) |
| `SWAGGER_ENABLED` | — (on) | `false` conseillé | PHASE 60 : `/api/docs` off en prod sauf `=true` |
| `JWT_ACCESS_SECRET` | requis | requis | Aucun fallback (bon) |
| `JWT_REFRESH_SECRET` | présent | — | **Déclaré mais jamais lu** — trompeur |
| `NEXT_PUBLIC_API_URL` | doit inclure `/api/v1` | idem (**build-time**) | `.env` racine sans `/api/v1` (piège) ; à définir avant le build |

### Variables OpenAI utilisées mais absentes de `.env.example`

`OPENAI_MODEL`, `OPENAI_SUPPORT_MODEL`, `OPENAI_MODERATION_MODEL` — à documenter.

---

## Builds

```bash
pnpm --filter @coligo/backend-api build   # vérifié EXIT=0 (phase 51)
pnpm --filter @coligo/web build           # vérifié EXIT=0 (phase 51)
pnpm --filter @coligo/admin build         # vérifié EXIT=0 (phase 51)
```

> Note : lancer `pnpm build` **pendant** que les serveurs de dev tournent écrase
> `.next` et provoque des 500 transitoires. L'admin `:3001` répond actuellement
> **500** (artefact local) — un `pnpm dev:admin` le rétablit ; ce n'est pas un
> bug applicatif.

---

## Séquence recommandée

PHASE 54 (i18n) → PHASE 55 (compte & sécurité) → PHASE 56 (webhook & paiement
mobile) → PHASE 57 (BUG-12) → PHASE 58 (webhook runtime) → PHASE 59 (purge QA) →
PHASE 60 (préparation staging) → PHASE 61 (validation DTO) → PHASE 62 (masquage
erreurs Stripe) → PHASE 63 (préparation déploiement staging) → PHASE 64-B
(modèle compte unique) → PHASE 64-C (refonte UI Accueil + Mon espace) → PHASE
64-D (édition profil + séparation KYC) → PHASE 64-E (harmonisation UI pages
restantes) → PHASE 64-F (test complet parcours web) → PHASE 64-G (nettoyage final
web + référence Flutter) → PHASE 65 (architecture Flutter Android + iOS) → **PHASE
66 (génération android/ios + `pub get` + `analyze` 0 erreur + `test` vert,
identifiants `com.coligo.app`) ✅ validée** (build APK debug à finaliser sur une
machine avec plus de RAM — OOM Gradle, non-code ; iOS via macOS/Xcode) → **PHASE
67 (auth mobile complet : login/register/restauration/refresh-401/logout, Compte,
Modifier mes informations `PATCH /users/:id`, navigation protégée ; `analyze` 0
erreur, `test` 9/9 vert ; build APK non retenté) ✅ validée** → **PHASE 68 (Mes
colis + Créer colis `POST /parcels`, Mes trajets + Créer trajet `POST /trips`
avec gestion 403 KYC, marketplace voyageurs/expéditeurs `GET /trips`|`GET
/parcels` + filtres pays ; filtrage « mien » côté client faute d'endpoint scopé ;
`analyze` 0 erreur, `test` 18/18 vert ; build APK non retenté) ✅ validée** →
**PHASE 69 (réservations `GET /bookings` + détail/suivi `GET /bookings/:id` +
création `POST /bookings` depuis la marketplace voyageurs **sans paiement** ;
messagerie conversations + envoi `GET`/`POST /messaging/...` ; `analyze` 0
erreur, `test` 24/24 vert ; build APK non retenté) ✅ validée** → **PHASE 70
(Portefeuille `GET /payments/me/wallet` lecture seule ; Notifications
`GET /notifications/me` + marquage lu ; KYC statut `GET /kyc/me` ; Support liste
+ création `POST /support-tickets` ; Cadre légal statique MVP ; `analyze` 0
erreur, `test` 31/31 vert ; build APK non retenté) ✅ validée** → **PHASE 71 (QA
mobile complète backend local : 12 parcours revus code+contrat, endpoints
reconfirmés, routage/parsing validés ; 1 correctif mineur libellés paiement ;
`analyze` 0 erreur, `test` 35/35 vert ; QA réseau runtime à rejouer sur émulateur
— CORS bloque Flutter Web ; build APK non retenté) ✅ validée** → **PHASE 72
(refonte UI/UX premium alignée web : design system `lib/shared/ui/`, thème global
enrichi, tous les écrans redesignés ; **aucune logique/route/endpoint touchés** ;
`analyze` 0 erreur, `test` 35/35 vert ; build APK non retenté) ✅ validée** →
**test visuel Android** (RAM) puis paiement mobile (Stripe + deep link) + upload
KYC mobile → déploiement staging + écrans mobiles.

> **Modèle compte unique (PHASE 64-B) :** un seul compte ColiGo envoie des colis
> ET publie des trajets ; `sender`/`traveler` = rôles transactionnels, pas des
> types de comptes. Détail : [`../qa/phase-64b-single-account-model.md`](../qa/phase-64b-single-account-model.md).

---

## Classement des points restants (PHASE 63)

**Bloquant production** (pas staging initial) : migrations DB absentes
(`synchronize:true`) ; monitoring/alerting/backups automatiques.
**Bloquant staging si la fonction est requise** : stockage KYC `local` (éphémère)
→ `azure`.
**Non bloquant MVP** : e-mails `console`, email verification soft, JWT 7 j, CSP
off, comptes `@test.com` juin, table `"{table}"`, fichiers `*.backup*`, vars
déclarées non lues (`JWT_REFRESH_SECRET`, `PUBLIC_ADMIN_APP_URL`,
`STRIPE_CONNECT_CLIENT_ID`, `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN`).
**À traiter avant Flutter** : exécuter les smoke tests staging ; contrat mobile
déjà clarifié (P61-62). Détail : [`../qa/phase-63-staging-deployment-prep.md`](../qa/phase-63-staging-deployment-prep.md).
