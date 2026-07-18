# ColiGo — PHASE 53 : nettoyage pré-production + décisions produit

**Date :** 2026-07-18
**Nature :** audit, inventaire et **préparation**. **Aucune suppression réelle,
aucun code métier modifié, aucun paiement.**
**Documents liés :** [`manual-qa-run.md`](./manual-qa-run.md) §19 ·
[`preproduction-checklist.md`](../deployment/preproduction-checklist.md) ·
[`phase-52-4-refunds-disputes.md`](./phase-52-4-refunds-disputes.md)

---

## 1. État pré-production honnête

### ✅ Validé (runtime réel)

| Domaine | Preuve |
|---|---|
| Auth 3 rôles, escalade admin impossible | §12-13 `manual-qa-run.md` |
| KYC complet (upload → review → verified) | §12.4 |
| Trajets / colis / matching | §12.5 |
| Réservation + verrou de capacité (concurrence) | §13.2 |
| **Paiement Stripe test RÉEL** (`simulation: false`) | §16 · §18 |
| Livraison → release → payout `PAYABLE → PROCESSING → PAID` | §16 |
| **BUG-11 corrigé** — wallet déduit les payouts | §17 |
| **Refund complet + partial + litiges financiers** | §18 · `phase-52-4` |
| Aucun sur-remboursement (reliquat exact) | §18.3 |
| Garde-fous (double refund, refund après payout, release sans livraison…) | §18 |
| Emails `console` → `skipped`, aucun envoi réel | partout |

### 🔴 Bloquant PRODUCTION

| # | Sujet | Détail |
|---|---|---|
| P-1 | **Webhook Stripe non testé** | Stripe CLI absente. Si l'utilisateur ferme l'app après paiement, **rien ne confirme** — `confirm-checkout-session` (retour web) est le seul chemin testé |
| P-2 | **Suppression de compte absente** | Aucune route. **Exigence RGPD + rejet App Store / Play Store garanti** |
| P-3 | **Mot de passe oublié absent** | Aucune route de reset |
| P-4 | **Vérification d'email absente** | `isEmailVerified` existe, aucun endpoint ne le déclenche |
| P-5 | **i18n incohérent** | FR/EN mélangés, valeurs métier brutes → **PHASE 54** |
| P-6 | **Compte admin QA en base** | `qa-admin-phase50@coligo.test` — accès total, à purger |
| P-7 | **Payout = `manual_external`** | Aucun virement réel : constatation admin. Décision D-B |
| P-8 | **success_url en dur `localhost:3000`** | Déploiement staging/prod cassera le retour paiement |

### 🟠 Important, non bloquant

| # | Sujet |
|---|---|
| I-1 | **BUG-12** — partial refund n'ajuste pas la part voyageur (déficit potentiel) |
| I-2 | **Refresh token absent** — JWT 7 j, déconnexion sèche |
| I-3 | 3 DTO corrigés (52-1) mais **5 endpoints à corps non validé** (`type` TS) subsistent |
| I-4 | Erreurs Stripe brutes exposées au client |
| I-5 | 4 contrôleurs morts (`analytics`, `insurance`, `safescan`, `wallets`) |
| I-6 | 17 fichiers `.backup*` dans `apps/web/src/` (gitignorés mais présents) |

### 🟢 Peut attendre (post-MVP)

Pagination des listes · notifications push · offline · virement Afrique · i18n admin.

### Blocage par cible

| Cible | Bloqué par |
|---|---|
| **Flutter (démarrage)** | Rien de dur — auth/KYC/colis/trajets/matching/réservation/paiement/refund **tous vérifiés**. Décisions D-C, D-E à trancher avant les écrans concernés |
| **Paiement mobile** | success_url en dur (P-8) + deep links absents + décision D-C |
| **Production** | P-1 à P-8 |

---

## 2. Inventaire des données QA (dry-run — AUCUNE suppression effectuée)

### 2.1 État brut de la base locale

| Table | Total |
|---|---|
| users | 19 |
| bookings | 29 |
| parcels | 39 |
| trips | 28 |
| kyc_verifications / kyc_files | 4 / 3 |
| payment_transactions | 17 |
| payout_transactions | 4 |
| disputes | 10 |
| notifications | 154 |
| email_logs | 69 |

### 2.2 Trois lots distincts — ne PAS confondre

| Lot | Identification | Nature | Purge ? |
|---|---|---|---|
| **A — QA phases 50-52** | comptes `@coligo.test` (9) | Créé par mes sessions | **OUI** |
| **B — Ancien test juin** | comptes `@test.com` (6) + payouts `tr_dev_*` | Test antérieur | À trancher (hors périmètre 53) |
| **C — Comptes personnels réels** | `cosgbet@gmail.com` (**votre admin**), `cossou@gmail.com`, `cossouesteve@gmail.com` | **RÉEL — NE JAMAIS PURGER** | **NON** |

> ⚠️ `cosgbet@gmail.com` est **votre compte admin réel** (créé le 16/06), à ne pas
> confondre avec le compte QA `qa-admin-phase50@coligo.test`.

### 2.3 Dry-run — données liées aux 9 comptes `@coligo.test`

```
users QA              =  9   (dont 1 admin : qa-admin-phase50@coligo.test)
bookings (sender QA)  =  6
parcels (sender QA)   =  9
trips (traveler QA)   =  4
kyc_verifications QA  =  1
kyc_files QA          =  3   (fichiers disque : storage/kyc/47d7ff63-.../)
payments (payer QA)   =  5   (dont 3 vrais Stripe test, 2 released/refunded)
payouts (traveler QA) =  2   (713d818b paid + 90675e4b pending)
disputes QA           =  5
notifications QA      = 74
email_logs (QA dest)  = 67   (tous skipped)
```

### 2.4 Détail financier QA (phases 52)

| Objet | Statut | Note |
|---|---|---|
| `03d1bcdb` payment | `released` | vrai Stripe test 52-2 |
| `d4537eb6` payment | `refunded` | refund Stripe réel 52-4 |
| `8cc92677` payment | `refunded` | partiel + refund_sender 52-4 |
| `633b4a52` payment | `released` | litige→release 52-4 |
| `713d818b` payout | `paid` | réf. **fictive** `TEST_TRANSFER_PHASE_52_2` |
| `90675e4b` payout | **`pending`** | laissé volontairement en traitement (52-4) |

### 2.5 Fichiers KYC sur disque

```
apps/backend/api/storage/kyc/47d7ff63-75a2-436b-a231-dca86d24d38d/
  3012a27f-….png   3a15af56-….pdf   40cfe206-….jpg
```

Fichiers de test **factices** (PNG/JPEG/PDF 1×1, aucune donnée personnelle),
générés en 50-3. `storage/` est **gitignoré** — jamais versionné.

### 2.6 Plan de purge (À EXÉCUTER PAR VOUS — non exécuté ici)

> **La suppression réelle n'a PAS été faite.** Elle est **risquée** (ordre des
> clés étrangères, données financières) et la consigne l'interdit sans votre
> validation explicite. Voici le plan sûr.

**Prérequis :** sauvegarde d'abord (`pg_dump`), base **locale uniquement**.

**Ordre de suppression** (enfants → parents, pour respecter les FK) :

```sql
-- BASE LOCALE DE DÉVELOPPEMENT UNIQUEMENT — vérifier le périmètre AVANT
BEGIN;
WITH qa AS (SELECT id::text AS id FROM users WHERE email LIKE '%@coligo.test')
-- 1. Contrôler ce qui sera touché (DRY-RUN : exécuter les SELECT COUNT d'abord)
-- 2. Puis, une fois validé :
DELETE FROM notifications      WHERE "userId"::text     IN (SELECT id FROM qa);
DELETE FROM disputes           WHERE "senderId"::text   IN (SELECT id FROM qa)
                                  OR "travelerId"::text IN (SELECT id FROM qa);
DELETE FROM payout_transactions  WHERE "travelerId"::text IN (SELECT id FROM qa);
DELETE FROM payment_transactions WHERE "payerId"::text    IN (SELECT id FROM qa);
DELETE FROM kyc_files          WHERE "userId"::text     IN (SELECT id FROM qa);
DELETE FROM kyc_verifications  WHERE "userId"::text     IN (SELECT id FROM qa);
DELETE FROM bookings           WHERE "senderId"::text   IN (SELECT id FROM qa)
                                  OR "travelerId"::text IN (SELECT id FROM qa);
DELETE FROM parcels            WHERE "senderId"::text   IN (SELECT id FROM qa);
DELETE FROM trips              WHERE "travelerId"::text IN (SELECT id FROM qa);
DELETE FROM email_logs         WHERE "to" LIKE '%@coligo.test';
DELETE FROM users              WHERE email LIKE '%@coligo.test';
-- Vérifier les compteurs, puis COMMIT; (ou ROLLBACK; en cas de doute)
COMMIT;
```

**Fichiers KYC disque** (après la purge SQL) :
```bash
rm -rf apps/backend/api/storage/kyc/47d7ff63-75a2-436b-a231-dca86d24d38d
```

**Ne JAMAIS** inclure dans la purge : `cosgbet@gmail.com`, `cossou@gmail.com`,
`cossouesteve@gmail.com`. **Le lot B (`@test.com` juin) est hors périmètre** de
cette phase : décider séparément.

> ⚠️ **Sessions Stripe test** : les Checkout Sessions et refunds créés existent
> **dans votre compte Stripe test** (dashboard `test mode`). Ils n'affectent
> aucune donnée réelle et **n'ont pas besoin d'être purgés** (mode test), mais
> ils resteront visibles dans le dashboard Stripe test.

---

## 3. Décisions produit critiques

| ID | Décision | Options | Recommandation | Impact | Urgence |
|---|---|---|---|---|---|
| **D-A** | **BUG-12** répartition du partial refund | (a) sur marge ColiGo · (b) sur part voyageur · (c) prorata commission/voyageur · (d) bloquer `release` après partiel tant que non arbitré | **(d) court terme + (c) cible** : bloquer le release après un partiel jusqu'à recalcul au prorata | Financier direct (déficit possible) | **Haute** |
| **D-B** | **Payout** réel | (a) rester `manual_external` MVP · (b) Stripe Connect · (c) fournisseur Afrique plus tard | **(a) pour le MVP**, (b) avant volume, (c) selon corridors | Trésorerie / conformité | Moyenne |
| **D-C** | **Paiement mobile** | (a) Checkout WebView + deep link · (b) PaymentSheet natif · (c) web only MVP | **(a)** : backend déjà prêt, exige deep links (P-8) | Bloque écran paiement Flutter | **Haute** |
| **D-D** | **Webhook Stripe** | (a) Stripe CLI local · (b) endpoint public prod · (c) fallback polling | **(a) pour tester + (b) en prod** ; garder `confirm-checkout-session` en secours | Paiements perdus si app fermée | **Haute** |
| **D-E** | **Auth** | refresh token · logout serveur · durée JWT | **Refresh token + JWT court (15-60 min)**, ou assumer reconnexion 7 j pour MVP | UX mobile | Moyenne |
| **D-F** | **Compte** | reset MDP · vérif email · suppression compte | **Les trois avant production** — suppression = obligation store/RGPD | Rejet store, conformité | **Haute** |
| **D-G** | **i18n** | web FR/EN · admin FR-only ou bilingue · backend codes vs labels · mobile localise · centralisation constantes | **Backend renvoie des CODES** (`status`, `category`, `reason`) ; web/mobile traduisent ; admin FR-only MVP ; **centraliser les labels** | Bloque cohérence mobile | **Haute → PHASE 54** |

---

## 4. PHASE 54 — Correction traduction / i18n globale ColiGo (préparée, NON exécutée)

> **Objectif :** une langue choisie = **toute** l'interface dans cette langue.
> Pas de mélange FR/EN. Pas d'affichage direct de valeurs métier. Pas de
> traduction bricolée page par page. **Centralisation des labels métier.**

### 4.1 Problèmes déjà observés (preuves)

| Problème | Preuve |
|---|---|
| `Clothing` dans une page FR | `bookings/page.tsx:369` — table EN dupliquée à côté de la table FR (`:352`) |
| Tables de traduction **dupliquées par page** | `bookings/page.tsx` **et** `parcels/page.tsx` redéfinissent `clothing/electronics/…` |
| Rustines FR→EN | `bookings/page.tsx:380` — `'petit électronique'` + `'petit electronique'` (variante sans accent) |
| **9 pages sans `useLanguage`** | `/dashboard`, `/explore`, `/profile`, `/bookings`, `/legal/*` (privacy/safety/terms), `/publish-parcel`, `/publish-trip` |
| **Admin : aucun i18n** | `apps/admin/src/lib/` = `api.ts` seul ; libellés FR en dur |
| **Backend renvoie du FR** | 456 chaînes FR en dur dans les services (`'Nouvelle réservation'`, `'Seul le voyageur…'`) |
| `matchReasons` FR côté serveur | « Pays de départ et d'arrivée compatibles » — non localisable |
| Notifications FR côté serveur | `title`/`message` en français |

### 4.2 Périmètre exact de la PHASE 54

**Valeurs métier à centraliser (backend → codes, front → labels) :**
- catégories colis · statuts colis/trajets/réservations/paiements
- statuts KYC · statuts litiges · résolutions litige
- priorités support · types + canaux de notification
- raisons de litige · rôles

**Interface :**
- boutons · labels de formulaire · messages d'erreur
- 9 pages web sans `useLanguage` → à brancher
- supprimer les tables de traduction dupliquées → **1 source centralisée**
- décision admin : FR-only (recommandé MVP) ou bilingue

**Backend :**
- exposer des **codes** stables (déjà le cas pour `status`/`category`/`reason`)
- **ne pas** compter sur les libellés FR renvoyés (`matchReasons`, notifications)
- fournir éventuellement un `code` structuré pour les notifications
  (ex. `{ type, code, params }`) que le front traduit

**Mobile (futur) :**
- localiser **localement** à partir des codes
- ne jamais afficher un texte serveur brut comme libellé final

### 4.3 Règles cibles PHASE 54

1. Une seule langue active = zéro mot de l'autre langue à l'écran.
2. Aucune valeur d'enum affichée brute (`paid`, `pending`, `clothing`).
3. Une **source unique** de labels métier (ex. `packages/shared` ou `lib/i18n`).
4. Le backend renvoie des **codes**, pas des phrases traduites, pour tout ce qui
   est affiché à l'utilisateur final.
5. Chaque page web passe par `useLanguage` (ou un équivalent centralisé).

### 4.4 Hors périmètre PHASE 54

Refonte design · nouvelles langues au-delà de FR/EN · traduction du contenu
utilisateur (titres de colis saisis) · i18n mobile effectif (Flutter pas commencé).

---

## 5. Séquence recommandée après PHASE 53

1. **PHASE 54 — i18n globale** (préparée ici).
2. **PHASE 55 — Compte & sécurité** : reset MDP, vérif email, **suppression de
   compte** (D-F), refresh token (D-E).
3. **PHASE 56 — Webhook & paiement mobile** : Stripe CLI + webhook (D-D),
   deep links + success_url configurable (P-8, D-C).
4. **PHASE 57 — BUG-12** : arbitrage D-A puis correction.
5. **Purge QA + admin QA** avant toute mise en staging.
6. Flutter seulement après 54 + 55 + 56.

> **Le projet n'est PAS production-ready** : webhook, refresh token, suppression
> de compte et i18n ne sont pas traités (règle 17).
