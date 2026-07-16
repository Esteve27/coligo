# ColiGo — Bugs détectés en PHASE 50-3 (QA marketplace runtime)

**Date :** 2026-07-16
**Session :** QA runtime complète avec comptes admin / traveler / sender QA locaux
**Rapport de session :** [`manual-qa-run.md`](./manual-qa-run.md)
**Nature :** diagnostic uniquement. **Aucun code n'a été modifié.**
Corrections prévues en **PHASE 50-4 — Corrections marketplace après QA complète**.

> Tous les bugs ci-dessous ont été **reproduits réellement** contre l'API en
> fonctionnement. Aucun n'est déduit d'une simple lecture de code.

---

## 🔴 BLOQUANT

### BUG-06 — `POST /bookings` renvoie 500 : aucune réservation n'est créable

**C'est le bug le plus grave du projet.** Il coupe la marketplace en deux.

| | |
|---|---|
| **Endpoint** | `POST /api/v1/bookings` |
| **Statut réel** | **500 Internal Server Error** |
| **Reproductibilité** | **3/3** — `{parcelId, tripId}` et `{parcelId, tripId, senderId, travelerId}` |
| **Fichier** | `apps/backend/api/src/modules/bookings/bookings.service.ts:135-140` |

**Cause racine — identifiée et prouvée.** Le service verrouille le trajet en
chargeant simultanément la relation `traveler` :

```ts
const trip = await manager.findOne(TripEntity, {
  where: { id: tripId },
  relations: { traveler: true },        // => LEFT JOIN "users"
  lock: { mode: 'pessimistic_write' },  // => FOR UPDATE
});
```

TypeORM génère `... FROM "trips" LEFT JOIN "users" ... FOR UPDATE`, que
**PostgreSQL refuse par conception**.

**Preuve — log PostgreSQL, horodaté sur la tentative de réservation
(`2026-07-16 06:37:09`) :**

```
ERREUR: FOR UPDATE ne peut être appliqué sur le côté possiblement NULL
        d'une jointure externe
INSTRUCTION: SELECT ... FROM "trips" "TripEntity"
             LEFT JOIN "users" "TripEntity__TripEntity_traveler"
             ON "TripEntity__TripEntity_traveler"."id"="TripEntity"."travelerId"
             WHERE (("TripEntity"."id" = $1)) FOR UPDATE
```

Reproduction indépendante en SQL brut : même erreur.

**Impact — cascade complète :**

| Fonction | État |
|---|---|
| Réservation | ❌ impossible |
| Paiement | ❌ inatteignable (exige une réservation) |
| Wallet voyageur / payout | ❌ inatteignable |
| Messagerie | ❌ inatteignable (conversation liée à une réservation) |
| Litiges | ❌ inatteignable (exige un `bookingId`) |
| Reviews | ❌ inatteignable |

**C'est une régression, pas un manque.** La table `bookings` contient **23
réservations** créées lors de lots antérieurs : ce chemin fonctionnait avant que
le verrou pessimiste ne soit introduit.

**Pourquoi aucun build ne l'a vu :** le code compile parfaitement. L'erreur est
produite par PostgreSQL **à l'exécution**, sur une requête générée par TypeORM.

**Pistes pour PHASE 50-4** (à arbitrer — **non appliquées**) :
1. Retirer `relations: { traveler: true }` de la requête verrouillée et charger le
   voyageur par une seconde requête (le plus simple, le plus sûr).
2. Restreindre le verrou à la table `trips` (`lock: { mode: 'pessimistic_write',
   tables: ['trips'] }`) → génère `FOR UPDATE OF "trips"`.
3. Verrouiller via un `SELECT ... FOR UPDATE` explicite sur `trips` seul.

> ⚠️ Le verrou pessimiste protège la **capacité du trajet** contre les
> réservations concurrentes. **Ne pas le supprimer purement et simplement** : ce
> serait échanger un 500 contre une corruption de capacité.

---

## 🟠 IMPORTANT

### BUG-07 — Quatre contrôleurs ne sont jamais routés (404)

Quatre modules déclarent `providers` et `exports` mais **jamais `controllers`** :
leurs contrôleurs sont du **code mort**.

| Module | Contrôleur existant | Route | Réel |
|---|---|---|---|
| `analytics` | `analytics.controller.ts` | `GET /analytics` | **404** |
| `insurance` | `insurance.controller.ts` | `GET /insurance` | **404** |
| `safescan` | `safescan.controller.ts` | `GET /safescan` | **404** |
| `wallets` | `wallets.controller.ts` | `GET /wallets` | **404** |

Exemple (`wallets.module.ts`) :

```ts
@Module({
  providers: [WalletsService],
  exports: [WalletsService],   // ← aucun `controllers: [WalletsController]`
})
```

**Vérifié :** `grep -c 'controllers'` = **0** pour ces 4 modules, **1** pour
`reviews` (qui répond bien 200).

**Impact :** faible fonctionnellement — le wallet réellement utilisé est
`GET /payments/me/wallet` (**200 ✅ vérifié**). Mais c'est trompeur : un
développeur mobile lisant le code croira que `GET /wallets` existe.
**Décision requise en 50-4 :** router ces contrôleurs, ou supprimer le code mort.

### BUG-08 — Refus de propriété en 400 au lieu de 403 (famille BUG-03)

BUG-03 (PHASE 50-2) n'a été corrigé que sur `parcels.service.ts`. La même
incohérence subsiste ailleurs — **vérifiée au runtime** :

| Action (par un non-propriétaire) | Code réel | Attendu |
|---|---|---|
| `POST /payments/bookings/:id/initiate` — « Seul l’expéditeur du colis peut initier ce paiement » | **400** | 403 |
| `POST /trips` par un `sender` — « Seul un voyageur peut publier un trajet. » | **400** | 403 |
| `POST /parcels` avec `senderId` d'autrui | **400** | 403 |

Sources : `payments.service.ts`, `account-access.service.ts:26` et `:58`.

**Contre-exemples corrects (403 vérifiés) :** messagerie, litiges, support,
bookings, notifications, KYC, users, et `PATCH`/`DELETE` colis (corrigé en 50-2).

**Impact mobile :** un client Flutter ne peut pas se fier au code HTTP pour
distinguer « corrige ton formulaire » de « tu n'as pas le droit ».

---

## 🟡 MINEUR

### BUG-09 — Champs KYC hérités exposés à `null`

`POST /kyc/submit` renvoie `documentFrontUrl: null`, `documentBackUrl: null`,
`selfieUrl: null` à côté des `*FileId` réellement utilisés. Champs hérités d'un
ancien modèle. **Aucun `storagePath` n'est exposé** — la sécurité est intacte.
Bruit de contrat : à retirer ou documenter pour le mobile.

---

## 📄 DOCUMENTATION

### DOC-01 — `critical-paths.md` surestime la validation du support

La checklist affirme (Parcours 9, étape 1) : *« Créer un ticket (sujet ≥ 5,
description ≥ 20) »*.

**Réel :** `CreateSupportTicketDto` n'impose **aucun `MinLength`** — seulement
`@IsNotEmpty()` + `@MaxLength(180)` sur `subject` et `@MaxLength(4000)` sur
`description`.

**Vérifié :** un ticket avec `description: "trop court"` (10 caractères) est
accepté → **201**.

Ce n'est **pas un bug applicatif** : c'est la **checklist qui est fausse**. Un
testeur suivant ce document conclurait à tort à un bug. À corriger en 50-4 (ou
ajouter la validation si la règle métier est réellement voulue — décision produit).

---

## 🔍 OBSERVATIONS (pas des bugs)

### OBS-01 — Deux emails « sent » préexistants vers une adresse personnelle réelle

La table `email_logs` contient 3 entrées :

| Date | Statut | Destinataire |
|---|---|---|
| 2026-07-16 (cette session) | **`skipped`** ✅ | `qa-traveler-phase50@coligo.test` |
| 2026-07-08 | `sent` | `cossou@gmail.com` |
| 2026-06-24 | `sent` | `cossou@gmail.com` |

Les deux `sent` sont **antérieurs à cette session** et adressés à l'adresse
personnelle du développeur. **Cette session n'a produit qu'un seul email, en
`skipped`** — conforme au mode `console`, **aucun envoi réel**.

À savoir : le tableau de bord admin affichera donc « 2 envoyés » alors que
`EMAIL_PROVIDER=console`. Ce sont des **données historiques**, à purger avec le
reste des données de test.

### OBS-02 — `estimatedPriceUsd` dépend du prix/kg du trajet, pas de la constante

Vérifié : colis 2 kg sur un trajet à `pricePerKgUsd: 7` →
`estimatedPriceUsd: 18.99` = **2 × 7 + 4.99**, et non 2 × 6.99 + 4.99 = 18.97.

`calculateColigoPrice(weightKg, pricePerKgUsd = COLIGO_PRICING.PRICE_PER_KG_USD)`
utilise le prix du **trajet** quand il est fourni ; 6,99 $ n'est qu'un **défaut**.

**Comportement correct**, mais contre-intuitif : le mobile ne doit **jamais**
recalculer le prix avec 6,99 $ en dur — il afficherait un montant faux.

---

## PHASE 50-4 — Plan de correction proposé

| Priorité | Bug | Action |
|---|---|---|
| **1 — bloquant** | BUG-06 | Réparer `POST /bookings` **sans perdre le verrou de capacité**, puis rejouer réservation → paiement → wallet → payout → messagerie → litige |
| **2 — important** | BUG-08 | Uniformiser ownership → 403 (`payments.service.ts`, `account-access.service.ts`) |
| **3 — important** | BUG-07 | Router ou supprimer les 4 contrôleurs morts |
| **4 — mineur** | BUG-09 | Nettoyer les champs KYC hérités |
| **5 — doc** | DOC-01 | Corriger `critical-paths.md` (ou ajouter la validation) |

> **Après BUG-06 uniquement**, les parcours E, F, H, J deviendront testables. Tant
> qu'il n'est pas corrigé, **le cœur de la marketplace reste non validé** et le
> développement Flutter sur ces écrans serait prématuré.
