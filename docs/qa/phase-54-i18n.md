# ColiGo — PHASE 54 : correction i18n globale (labels métier centralisés)

**Date :** 2026-07-18
**Périmètre :** `apps/web/src` uniquement. **Backend non modifié.**
**Build web :** ✅ `Compiled successfully` (exit 0).

---

## 1. Cause racine du bug « Clothing dans une page française »

Dans `/parcels/new`, la liste des catégories était un **tableau brut mixte
FR/EN** dont chaque chaîne servait **à la fois de `value` envoyée à l'API et de
libellé affiché** :

```ts
// AVANT (parcels/new)
const categories = ['Documents','Clothing','Accessoires','Produits personnels',
                    'Petit électronique','Aliments','Other'];
// <option value={item}>{item}</option>   -> "Clothing" affiché tel quel, en FR comme en EN
```

Conséquences : mélange FR/EN à l'écran **et** valeur métier instable stockée en
base (`"Clothing"`, `"Produits personnels"`…). Le backend accepte `category` en
**texte libre** (pas d'enum), d'où la prolifération de variantes.

Chaque page avait en plus **sa propre table de traduction** recopiée
(`/parcels`, `/bookings`, `/senders`), avec des rustines (`'petit électronique'`
+ `'petit electronique'` sans accent).

---

## 2. Architecture retenue : une source unique

**Nouveau fichier : `apps/web/src/lib/business-labels.ts`.**

Principe : **le code (valeur d'enum backend) n'est jamais affiché brut.** On passe
toujours par `get…Label(value, language)`.

```ts
clothing  ->  { fr: 'Vêtements', en: 'Clothing' }
```

- Clés canoniques = valeurs exactes des enums backend
  (`ParcelStatus`, `BookingStatus`, `PaymentStatus`, `PayoutStatus`, `KycStatus`,
  `DisputeStatus`, `DisputeResolution`, `SupportTicketStatus/Priority/Category`,
  `NotificationType`, `UserRole`).
- **Alias historiques** mappés vers le même label (catégories en texte libre :
  `clothes`, `vêtements`, `vetements` → « Vêtements » / « Clothing »).
- **Fallback propre** : toute valeur inconnue passe par `humanizeFallback`
  (`in_transit` → « In transit »), jamais le code technique nu.

### Fonctions exposées

`getParcelCategoryLabel` · `getParcelCategoryOptions` · `getParcelStatusLabel` ·
`getTripStatusLabel` · `getBookingStatusLabel` · `getPaymentStatusLabel` ·
`getPayoutStatusLabel` · `getKycStatusLabel` · `getDisputeStatusLabel` ·
`getDisputeResolutionLabel` · `getSupportPriorityLabel` · `getSupportStatusLabel` ·
`getSupportCategoryLabel` · `getNotificationTypeLabel` · `getRoleLabel`

Plus `PARCEL_CATEGORY_VALUES` (valeurs canoniques pour les `<select>`).

---

## 3. Pages corrigées

| Page | Correction |
|---|---|
| `/parcels/new` | Select catégorie : **valeurs canoniques** (`documents`, `clothing`…) + libellé via `getParcelCategoryLabel`. État initial `'documents'`. **Bug « Clothing en FR » résolu.** |
| `/parcels/[id]/edit` | Même correction ; **préserve la valeur héritée** si hors liste canonique (pas de perte de données à l'édition) |
| `/parcels` | 2 tables locales (catégories + statuts) supprimées → délèguent au central |
| `/bookings` | 3 tables locales (statut, paiement, catégorie) supprimées → central |
| `/senders` | Table catégorie locale supprimée → central |
| `/matching` | **Ne s'appuie plus sur `matchReasons` (FR serveur)** : priorise l'objet `reasons` (drapeaux booléens = codes) pour un libellé **réellement localisé** |

**Net : −158 lignes** de tables de traduction dupliquées.

### Catégories colis — FR / EN vérifiées

| value (API) | FR | EN |
|---|---|---|
| `documents` | Documents | Documents |
| `clothing` | Vêtements | Clothing |
| `accessories` | Accessoires | Accessories |
| `personal_products` | Produits personnels | Personal products |
| `small_electronics` | Petit électronique | Small electronics |
| `food` | Alimentaire | Food |
| `other` | Autre | Other |

### Statuts — centralisés (extraits)

`pending` → En attente / Pending · `paid` → Payé / Paid · `released` → Libéré /
Released · `refunded` → Remboursé / Refunded · `requires_action` → Action requise
/ Action required · `payable` → À verser / Payable · `disputed` → En litige /
Disputed · `approved` → Approuvé / Approved.

---

## 4. Backend — NON modifié (documenté)

Conformément à la règle « si trop risqué, ne pas modifier le backend et
documenter » : les **456 chaînes FR en dur** des services n'ont pas été touchées.

**Le seul point qui impactait l'affichage a été neutralisé côté web** :
`matchReasons` (phrases FR du backend) n'est plus la source d'affichage — le web
reconstruit les raisons à partir de l'objet `reasons` (codes booléens), déjà
bilingue. Vérifié : le backend envoie bien `reasons`
(`sameDepartureCountry`, `enoughWeight`…).

**Restent FR côté serveur (affichés tels quels aujourd'hui) :**

| Source | Champ | Impact |
|---|---|---|
| Notifications | `title`, `message` | Affichés en FR même en EN. Le **type** est traduit (badge), mais le corps reste FR |
| Disputes / Support | messages générés serveur | idem |

**Recommandation pour une phase backend ultérieure :** exposer un **code
structuré** par événement (ex. `{ type, code, params }`) que le web traduit. Ne
pas casser les champs existants. Hors périmètre PHASE 54.

---

## 5. Admin — FR-only assumé (MVP)

`apps/admin` n'a **aucune infrastructure i18n** (`lib/` = `api.ts` seul). Décision
provisoire : **admin reste en français pour le MVP**. Non modifié dans cette
phase (le périmètre autorisait `apps/web` ; l'admin aurait demandé de créer toute
une couche i18n = refonte, exclue). À rendre bilingue seulement si besoin métier.

---

## 6. Pages web encore FR-only ou statiques (limites connues)

| Page | État |
|---|---|
| `/dashboard`, `/explore`, `/profile` | Sans `useLanguage` — textes FR. **Pas de valeur métier brute** (le vrai bug était les catégories/statuts, corrigé). À brancher sur `useLanguage` dans une passe UI ultérieure |
| `/legal/privacy`, `/legal/safety`, `/legal/terms` | Contenu légal **FR-only** — à traduire avec relecture juridique, pas automatiquement |
| `/publish-parcel`, `/publish-trip` | Simples `redirect()` — aucun texte |

Ces pages **ne mélangent pas** FR/EN et **n'affichent pas de valeur métier
brute** : elles sont FR-only, ce qui est une limite documentée, pas le bug visé.

---

## 7. Vérifications

- ✅ Build web `Compiled successfully` (exit 0), 3 rebuilds successifs.
- ✅ `grep 'Clothing'` hors `business-labels.ts` → **plus aucun tableau/dictionnaire
  de catégories dupliqué** dans les pages.
- ✅ Rustines `'petit electronique'` (sans accent) supprimées.
- ✅ Aucun affichage brut de statut métier en JSX (les occurrences `.status`
  restantes sont des `className` ou des codes HTTP, pas du texte affiché).
- ✅ Pages `/parcels/new`, `/parcels`, `/matching`, `/senders` → 200 ;
  `/bookings` → 200 (après recompilation dev).
- ⏳ **Bascule visuelle FR↔EN à confirmer dans un navigateur** : les `<select>`
  sont rendus côté client, donc la localisation dynamique n'apparaît pas dans le
  HTML servi par curl. La logique est prouvée par la source + le build.

---

## 8. Règles pour ne plus réintroduire le bug

1. **Ne jamais** écrire un tableau de catégories/statuts en dur dans une page.
2. **Ne jamais** afficher `x.status` / `x.category` bruts en JSX.
3. Toujours importer depuis `lib/business-labels.ts`.
4. Un `<select>` de catégorie utilise `PARCEL_CATEGORY_VALUES` comme `value` et
   `getParcelCategoryLabel` comme libellé.
5. Le backend renvoie des **codes** ; le web traduit. Ne pas afficher une phrase
   serveur (FR) comme libellé final.

---

## 9. Impact Flutter

Le mobile devra **répliquer cette approche** : localiser à partir des **codes**
(`status`, `category`, `reason`, `type`), jamais afficher un texte serveur brut.
`business-labels.ts` sert de **référence des libellés FR/EN** à porter côté
Flutter (`lib/l10n` ou équivalent). Les notifications `title`/`message` restant en
FR côté serveur, le mobile devra gérer le même point (voir §4).

---

## 10. Reste à faire (hors PHASE 54)

- Brancher `/dashboard`, `/explore`, `/profile` sur `useLanguage`.
- Traduire les pages légales (relecture juridique).
- Backend : codes structurés pour notifications / messages (phase backend dédiée).
- Décision admin bilingue (aujourd'hui FR-only).
