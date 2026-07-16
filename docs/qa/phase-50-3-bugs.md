# ColiGo — Bugs détectés en PHASE 50-3 (QA marketplace runtime)

**Date :** 2026-07-16
**Session :** QA runtime complète avec comptes admin / traveler / sender QA locaux
**Rapport de session :** [`manual-qa-run.md`](./manual-qa-run.md)
**Nature :** diagnostic uniquement. **Aucun code n'a été modifié.**
Corrections prévues en **PHASE 50-4 — Corrections marketplace après QA complète**.

> Tous les bugs ci-dessous ont été **reproduits réellement** contre l'API en
> fonctionnement. Aucun n'est déduit d'une simple lecture de code.

---

> ## ✅ Statut après PHASE 50-4 (2026-07-16)
>
> | Bug | Statut | Preuve |
> |---|---|---|
> | **BUG-06** | ✅ **CORRIGÉ — vérifié runtime** | `POST /bookings` → **201**. Verrou de capacité **conservé et prouvé** par test de concurrence |
> | **BUG-07** | ✅ **Traité — Option B (non routé, documenté hors MVP)** | Les 4 contrôleurs sont des *stubs* sans guard : les router créerait des routes **publiques** renvoyant un faux `status: ready` |
> | **BUG-08** | ✅ **CORRIGÉ — vérifié runtime** | 4 refus d'autorisation passés en **403** ; erreurs métier **restées en 400** ; 404 inchangé |
> | **BUG-09** | ⏸️ **Reporté — refonte requise** | Aucune couche de projection dans `kyc.service` ; masquer les champs imposerait un refactor du module KYC (sensible) ou une migration. Champs `null`, **aucune fuite** |
> | **DOC-01** | ✅ **CORRIGÉ** | `critical-paths.md` Parcours 9 corrigé |
>
> Détail complet des tests : [`manual-qa-run.md`](./manual-qa-run.md) §13.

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

### ✅ BUG-06 — CORRECTION APPLIQUÉE (PHASE 50-4)

**Piste retenue : n°1** (la plus simple et la plus sûre). Le verrou est
**conservé**, seule la relation inutile a été retirée :

```ts
const trip = await manager.findOne(TripEntity, {
  where: { id: tripId },
  lock: { mode: 'pessimistic_write' },   // ← conservé
});                                       // ← `relations: { traveler: true }` retiré
```

**Justification vérifiée avant modification :** dans toute la transaction, seule
la **colonne** `trip.travelerId` est lue (`validateBookingCreation`,
`assertTravelerCanReceiveBooking`, création du booking). La **relation**
`trip.traveler` n'était utilisée **nulle part**. Les relations complètes sont de
toute façon rechargées après le commit par `findOne(bookingId)` pour les
notifications et les emails.

**Preuves runtime :**

| Test | Avant | Après |
|---|---|---|
| `POST /bookings` | **500** | **201** ✅ |
| Statut initial | — | `pending` / `unpaid` ✅ |
| Montants backend | — | `priceUsd 18.99` = transport 14 + fixe 4,99 ; commission 2,10 (15 %) ; payout 11,90 ✅ |
| Capacité du trajet | inchangée | **20 → 18** ✅ |
| Statut du colis | — | `booked` ✅ |
| Accès participants / tiers | — | 200 / 200 / **403** ✅ |

**Le verrou fonctionne toujours — preuve par concurrence (le point critique) :**
deux `POST /bookings` **simultanés** de 6 kg chacun sur un trajet de **10 kg** :

```
requête A -> HTTP 201
requête B -> HTTP 400  "Le poids disponible du trajet est insuffisant pour ce colis"
capacité finale = 4     (= 10 - 6, jamais négative, jamais restée à 10)
```

Les transactions sont bien **sérialisées** par `FOR UPDATE` : **aucune
surréservation**. Le 500 n'a **pas** été échangé contre un risque d'overbooking.

**Autres garde-fous non régressés (vérifiés) :** capacité insuffisante → 400 et
capacité inchangée · doublon colis/trajet → 400 · transaction conservée.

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

### ✅ BUG-07 — DÉCISION PHASE 50-4 : **Option B — non routés, hors MVP**

Inspection des 4 contrôleurs : ce sont des **stubs de squelette**. Leur service
renvoie une constante :

```ts
list() { return { module: 'wallets', status: 'ready' }; }   // idem analytics/insurance/safescan
```

**Trois raisons de ne PAS les router :**

1. **Aucun `@UseGuards(JwtAuthGuard)`** → les router créerait **4 routes
   publiques non authentifiées**.
2. Ils renvoient un **faux « status: ready »** — précisément le genre de faux
   succès que la QA doit bannir. Aucune donnée réelle derrière.
3. Ils portent `@ApiExcludeController()` : ils ont été **délibérément masqués**
   de Swagger. Les activer irait contre l'intention d'origine.

**Décision : ne rien router.** Ce sont des **résidus de scaffolding hors MVP**.
Le vrai wallet est `GET /payments/me/wallet`.

> **Pour le mobile :** `/wallets`, `/analytics`, `/insurance` et `/safescan`
> **n'existent pas** et ne doivent **jamais** être comptés comme endpoints
> disponibles. Leur suppression pure et simple est à envisager hors de ce cycle.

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

### ✅ BUG-08 — CORRIGÉ (PHASE 50-4)

`BadRequestException` → `ForbiddenException` sur les **refus d'autorisation
uniquement** (utilisateur authentifié mais non habilité) :

| Fichier | Refus |
|---|---|
| `account-access.service.ts` | « Seul un voyageur peut publier un trajet. » · colis pour autrui · trajet pour autrui |
| `payments.service.ts` | « Seul l’expéditeur du colis peut initier ce paiement » · « Vous ne pouvez pas rembourser cette réservation » |
| `bookings.service.ts` | « Seul l’expéditeur du colis peut créer cette réservation » · « Seul le voyageur peut avancer ce statut de livraison » · « Vous ne pouvez pas annuler cette réservation » · « Seul le voyageur peut confirmer cette étape. » |
| `trips.service.ts` | « Vous ne pouvez modifier/supprimer que vos propres trajets » |

**Preuves runtime — autorisation → 403 :**

```
sender publie un trajet          -> 403
colis pour le compte d'autrui    -> 403
trajet d'autrui : PATCH          -> 403
sender avance statut livraison   -> 403
```

**Non-régression — les erreurs métier restent en 400, l'absence en 404 :**

```
paiement d'une résa non acceptée -> 400   (état métier, pas autorisation)
capacité insuffisante            -> 400
ressource introuvable            -> 404
```

**Volontairement laissés en 400** (règles **métier**, pas d'autorisation) :
« Le paiement est autorisé seulement après acceptation du booking » · « Le poids
disponible du trajet est insuffisant » · « Le payout ne peut être préparé que pour
un paiement au statut PAID » · « Le paiement voyageur ne peut être libéré que si
la livraison a été confirmée » · signature Stripe invalide · voyageur absent du
trajet.

> **Reste connu :** `trips.service.ts:40` et `:44` contiennent un contrôle de rôle
> **dupliqué** (toujours en 400) mais **inatteignable** : `account-access` lève
> désormais 403 avant. Code mort inoffensif, non touché.

---

## 🟡 MINEUR

### BUG-09 — Champs KYC hérités exposés à `null` — ⏸️ **REPORTÉ**

`POST /kyc/submit` renvoie `documentFrontUrl: null`, `documentBackUrl: null`,
`selfieUrl: null` à côté des `*FileId` réellement utilisés. Champs hérités d'un
ancien modèle. **Aucun `storagePath` n'est exposé** — la sécurité est intacte.
Bruit de contrat : à retirer ou documenter pour le mobile.

**Décision PHASE 50-4 : non corrigé — la correction n'est pas triviale.**

Analyse : ces trois champs sont des **colonnes de `KycVerificationEntity`**
(annotées `@deprecated`), et `kyc.service` **renvoie les entités directement** —
il n'existe **aucune couche de projection** (contrairement à `toVisibleParcel`
pour les colis). Les masquer imposerait :

- soit d'**introduire une projection sur tous les chemins KYC** (`submit`,
  `findMine`, `findAll`, `findOne`, `review`) → refactor d'un module sensible ;
- soit de **retirer les colonnes de l'entité** → avec `synchronize: true` hors
  production, TypeORM **supprimerait les colonnes** (risque de perte de données).

Les consignes de la phase interdisent de toucher au KYC hors nécessité et
demandent de reporter toute correction exigeant une refonte. **Impact réel :
nul** — champs `null`, aucune fuite, aucun usage web/admin (vérifié par `grep`).

**Reste pour une phase ultérieure.** Contournement mobile : ignorer ces trois
champs, n'utiliser que les `*FileId`.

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
testeur suivant ce document conclurait à tort à un bug.

### ✅ DOC-01 — CORRIGÉ (PHASE 50-4)

`docs/qa/critical-paths.md` Parcours 9 corrigé : l'étape annonce désormais
« `category` + `subject` + `description` non vides », avec une note explicitant
les contraintes **réelles** du DTO (`@IsNotEmpty`, `subject` max 180,
`description` max 4000, **aucun `MinLength`**) et le nom exact du champ de note
interne (**`isInternalNote`**). Les 6 étapes du parcours sont passées en `[m]`
(validées manuellement en 50-3).

**Le code support n'a pas été modifié** : ajouter une validation `MinLength`
serait un **changement de règle métier**, qui relève d'une décision produit et
non d'une correction de bug.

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

## PHASE 50-4 — Plan de correction — ✅ EXÉCUTÉ

| Priorité | Bug | Action | Résultat |
|---|---|---|---|
| **1 — bloquant** | BUG-06 | Réparer `POST /bookings` sans perdre le verrou | ✅ **corrigé + concurrence prouvée** |
| **2 — important** | BUG-08 | Uniformiser ownership → 403 | ✅ **corrigé + vérifié** |
| **3 — important** | BUG-07 | Router ou documenter les contrôleurs morts | ✅ **Option B — hors MVP** |
| **4 — mineur** | BUG-09 | Nettoyer les champs KYC hérités | ⏸️ **reporté (refonte)** |
| **5 — doc** | DOC-01 | Corriger `critical-paths.md` | ✅ **corrigé** |

**BUG-06 étant corrigé**, les parcours E (réservation), H (messagerie) et J
(litiges) ont été **rejoués et validés**. Le parcours F (paiement) est
**partiellement validé** : l'initiation fonctionne et crée une **vraie session
Stripe de test**, mais la **complétion du paiement exige un navigateur** —
détail dans [`manual-qa-run.md`](./manual-qa-run.md) §13.

**Le cœur de la marketplace est désormais exercé de bout en bout**, de
l'inscription jusqu'au litige, à l'exception de la complétion du paiement.
