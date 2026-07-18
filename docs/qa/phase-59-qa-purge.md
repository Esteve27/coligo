# ColiGo — PHASE 59 : purge des données QA avant staging

**Date :** 2026-07-18
**Nature :** nettoyage de la base **locale de développement** uniquement.
**Working tree :** clean avant et après (aucun code modifié). Builds ✅ ×3.

---

## 1. Pourquoi

Les phases 50 à 58 ont accumulé des données de test (comptes, réservations,
paiements Stripe test, payouts, litiges, KYC, notifications, tokens…). Avant la
préparation staging / Flutter, la base locale doit être remise dans un état
propre — **sans jamais toucher aux données non-QA ni aux comptes réels**.

## 2. Périmètre confirmé (validé par le fondateur)

| Classe | Nombre | Action |
|---|---|---|
| **QA `@coligo.test`** + `deleted+…@coligo.invalid` | **17 comptes** | **SUPPRIMÉ** |
| `@test.com` (juin, pré-phase-50) | 7 comptes | **CONSERVÉ** (hors périmètre — origine non documentée en 50-58) |
| Personnels réels : `cosgbet@gmail.com` (**admin**), `cossou@gmail.com`, `cossouesteve@gmail.com` | 3 comptes | **CONSERVÉ — intouché** |

**Critères QA appliqués :** email `@coligo.test` ou `deleted+…@coligo.invalid` ;
comptes sender/traveler/admin documentés phases 50-58 ; paiements `livemode:
false` / `mode: test` uniquement.

**Vérification FK préalable :** l'admin QA n'avait agi que sur des données QA
(0 audit_log / dispute / message / ticket QA-admin sur cible non-QA) → suppression
sûre sans casser de référence non-QA.

## 3. Backup (obligatoire, réalisé avant purge)

```
backups/qa-purge/coligo_before_qa_purge_20260718_075956.sql  (652 KB, 2304 lignes)
```
`pg_dump` complet, dossier **gitignoré** (`backups/`). Restauration possible via
`psql -d coligo -f <fichier>` sur une base vide.

## 4. Purge exécutée (transaction unique, `ON_ERROR_STOP`)

Ordre FK-safe (enfants → parents), **committée** :

| # | Table | Lignes supprimées |
|---|---|---|
| 1 | refresh_tokens | 32 |
| 2 | password_reset_tokens | 2 |
| 3 | email_verification_tokens | 8 |
| 4 | notifications | 102 |
| 5 | support_ticket_messages | 5 |
| 6 | support_tickets | 3 |
| 7 | messages | 2 |
| 8 | conversation_ai_analyses | 0 |
| 9 | reviews | 0 |
| 10 | disputes | 7 |
| 11 | payout_transactions | 3 |
| 12 | payment_transactions | 8 |
| 13 | matches | 0 |
| 14 | bookings | 9 |
| 15 | parcels | 12 |
| 16 | trips | 7 |
| 17 | kyc_files | 3 |
| 18 | kyc_verifications | 1 |
| 19 | audit_logs | 26 |
| 20 | email_logs (`@coligo.test`) | 105 |
| 21 | **users** | **17** |

**Fichiers KYC disque** : dossier `apps/backend/api/storage/kyc/47d7ff63-…/`
(3 fichiers PNG/PDF/JPG de test) supprimé.

> **Aucune donnée financière live** : tous les paiements QA étaient `livemode:
> false` (`mode: test`, `simulation: false` ou `requires_action`). **Aucun appel
> Stripe live.** Les sessions/refunds côté Stripe test ne sont pas supprimés
> (expirent seuls, historique test).

## 5. Vérifications post-purge (✅)

| Vérification | Résultat |
|---|---|
| Comptes `@coligo.test` restants | **0** ✅ |
| Admin actif restant | **`cosgbet@gmail.com`** (admin réel) ✅ |
| IDs financiers QA (`54e038e0`, `d229c38b`, `d2f9b92d`) | **supprimés** (0 occurrence) ✅ |
| `@test.com` juin conservés | **7** ✅ |
| Personnels réels conservés | **3** (cosgbet, cossou, cossouesteve) ✅ |
| `email_logs @coligo.test` | **0** ✅ |
| KYC disque QA | **supprimé** ✅ |
| API health / register / auth 401 | 200 / 201 / 401 ✅ |
| Build backend / web / admin | ✅ / ✅ / ✅ |

**État final base :** users 10 (7 `@test.com` + 3 réels), bookings 23, parcels 30,
trips 24, payment_transactions 12, payout_transactions 2 — **toutes non-QA**
(données de juin + comptes réels).

> **Note :** un compte de contrôle `postpurge-check-…@example.test` créé pour
> tester `register` après la purge a été **immédiatement supprimé** pour laisser
> la base propre.

## 6. Données conservées (justifié)

- **`@test.com` (juin)** + leurs bookings/payments/payouts/KYC : hors périmètre
  50-58, origine QA non prouvée pour cette phase (règle 8). À traiter dans une
  décision de nettoyage séparée si souhaité.
- **Comptes personnels réels** : jamais touchés.
- **`docs/qa/**`** : conservés (preuves des phases 50-58).
- **Anomalie de schéma `"{table}"`** (table vide, 0 ligne) : résidu d'un ancien
  `synchronize` — inoffensive, non traitée ici (hors périmètre purge QA).

## 7. Risques / limites

- La purge est **locale/dev**. En staging/prod, ne jamais rejouer ce script tel
  quel — les critères `@coligo.test` sont spécifiques au dev.
- Restauration possible via le backup si besoin (§3).
- Test des **pages admin** (users/payments/payouts/disputes) non exécuté : exige
  les identifiants de l'admin réel `cosgbet@gmail.com` (non détenus). Le backend
  répond correctement (health, guards) ; le fondateur peut vérifier l'UI admin
  avec ses identifiants.

## 8. Commandes utilisées (reproductibles)

```bash
# Backup
pg_dump -U postgres -h localhost -d coligo -f backups/qa-purge/coligo_before_qa_purge_<stamp>.sql

# Purge (transaction, ON_ERROR_STOP) — voir le script complet exécuté
psql -U postgres -h localhost -d coligo -v ON_ERROR_STOP=1 -f purge.sql

# Fichiers KYC QA
rm -rf apps/backend/api/storage/kyc/47d7ff63-75a2-436b-a231-dca86d24d38d
```

## 9. Statut

✅ **PHASE 59 validée.** Base locale nettoyée des données QA phases 50-58,
comptes réels et données non-QA intacts, admin réel préservé, aucun paiement
live touché, backup disponible, builds OK.

## 10. Prochaine étape recommandée

Base propre pour staging / Flutter. Restent des décisions optionnelles :
nettoyer les `@test.com` de juin (hors périmètre ici), et la table anomalie
`"{table}"`. Le contrat backend est prêt pour démarrer Flutter.
