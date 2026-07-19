# ColiGo — PHASE 64-G : nettoyage final web avant Flutter

**Date :** 2026-07-19
**Nature :** dernier audit + corrections ciblées du web utilisateur, et **synthèse
de référence pour Flutter**. **Aucun backend métier modifié, logique compte unique
renforcée.**
**Builds :** web ✅ · backend ✅ · admin ✅.

---

## 1. Objectif

Figer le web utilisateur comme **référence fonctionnelle et visuelle** pour
Flutter : responsive, textes FR/EN, états vides, erreurs, liens sensibles,
cohérence finale du modèle compte unique.

## 2. Pages contrôlées

`/`, `/account`, `/account/edit`, `/parcels`, `/trips`, `/bookings`, `/wallet`,
`/messages`, `/notifications`, `/kyc`, `/support`, `/travelers`, `/senders`,
`/payments/success`, `/payments/cancel`, `/legal` (+ pages d'édition
`/parcels/[id]/edit`, `/trips/[id]/edit`, `/matching`, `/users/[id]/public`).

## 3. Responsive (mobile / tablette)

Audit des grilles et breakpoints existants :

| Élément | Comportement mobile | État |
|---|---|---|
| `.dashboard-hero` (col. fixe 560px) | → `1fr` à ≤1280px | ✅ |
| `.dashboard-navbar` + nav-links | → `1fr` + `overflow-x:auto` à ≤1280px | ✅ |
| `.account-do-primary-grid` / `.account-do-secondary` | → `1fr` à ≤900px | ✅ |
| `.account-footer-cards` | → `1fr` à ≤900px | ✅ |
| `.account-edit-grid` | → `1fr` à ≤640px | ✅ |
| `.payment-result-*` | boutons pleine largeur à ≤520px | ✅ |
| `.legal-document-article` (col. 360px) | → `1fr` à ≤1100px | ✅ |

**Aucun débordement horizontal** identifié ; tous les composants récents ont
leurs breakpoints. Aucune correction responsive nécessaire.

## 4. Textes FR/EN

Toutes les pages utilisent des patterns bilingues (`tr(language, fr, en)` /
`COPY[language]`). Vocabulaire cohérent : « Mon espace », « Mes colis », « Mes
trajets », « Mes réservations », « Portefeuille », « Messages », « Notifications »,
« Support », « Modifier mes informations », « Vérifier mon identité ». **Aucun
mélange FR/EN** visible relevé (hors données métier). Pas de correction i18n
nécessaire.

## 5. États vides

| Page | État vide | Action |
|---|---|---|
| /parcels, /trips, /bookings | titre + description | ✅ |
| /wallet | « Aucun gain… » + CTA **Publier un trajet** | ✅ |
| /messages | titre + description (conversations issues des réservations) | ✅ |
| /notifications | « Aucune notification » | ✅ |
| /travelers | **amélioré** : + CTA **Envoyer un colis** (`/parcels/new`) | ✅ corrigé |
| /senders | **amélioré** : + CTA **Publier un trajet** (`/trips/new`) | ✅ corrigé |
| /support | liste de tickets vide gérée | ✅ |

Aucun état vide ne mentionne « compte expéditeur/voyageur ».

## 6. Erreurs utilisateur

Les erreurs passent par `getFriendlyApiErrorMessage` / `getActionBlockedFromError`
(web) et le masquage Stripe (PHASE 62). **Aucun JSON brut, aucune erreur Stripe
brute, aucune stack** côté client. Pages paiement : messages rassurants, pas de
détail technique.

## 7. Liens sensibles

| Lien | Cible | État |
|---|---|---|
| Modifier profil | `/account/edit` | ✅ |
| Vérifier identité | `/kyc` | ✅ |
| Trouver des voyageurs | `/travelers` | ✅ |
| Trouver des expéditeurs | `/senders` | ✅ |
| Envoyer un colis | `/parcels/new` | ✅ |
| Publier un trajet | `/trips/new` | ✅ |
| Mes réservations | `/bookings` | ✅ |
| Portefeuille | `/wallet` | ✅ |
| Messages | `/messages` | ✅ |
| Notifications | `/notifications` | ✅ |
| Support / Legal | `/support` / `/legal` | ✅ |
| Paiement annulé / confirmé | `/bookings` + `/account` | ✅ |

Tous valides (audit statique + PHASE 64-F).

## 8. Compte unique — corrections importantes

**Blocages UI par rôle supprimés** (le backend applique les vraies règles :
propriété + KYC) :

| Fichier | Avant | Après |
|---|---|---|
| `parcels/new/page.tsx` | `role !== 'sender'` **bloquait** la création de colis | tout compte peut envoyer un colis ✅ |
| `trips/new/page.tsx` | `role !== 'traveler'` **bloquait** la publication de trajet | tout compte peut publier (KYC seul garde-fou) ✅ |
| `trips/[id]/edit/page.tsx` | propriété jugée par `role === 'traveler'` | propriété par **id** (`travelerId`) ✅ |
| `parcels/[id]/edit/page.tsx` | propriété jugée par `role === 'sender'` | propriété par **id** (`senderId`) ✅ |
| `matching/page.tsx` | CTAs branchés par rôle | deux destinations pour tous ✅ |
| `users/[id]/public/page.tsx` | badge « Voyageur/Expéditeur » (type de compte) | badge neutre **« Membre ColiGo »** ✅ |

> Ces blocages étaient de **vrais bugs compte unique** : un compte `sender`
> (défaut) ne pouvait ni publier ni modifier un trajet côté web, alors que le
> backend l'autorise depuis PHASE 64-B.

**Recherche finale** (`apps/web/src`) : **0** occurrence « compte expéditeur/
voyageur », « Je suis un… », « Espace voyageur/expéditeur », « réservé aux… »,
« sender/traveler account/space ». Menu identique pour tous, aucun bouton caché
par rôle, aucune page utilisateur inaccessible au compte unique.

## 9. Corrections appliquées (récap)

- 2 blocages de création supprimés (`parcels/new`, `trips/new`).
- 2 propriétés d'édition passées de rôle → id (`trips/[id]/edit`, `parcels/[id]/edit`).
- CTAs matching neutralisés + nettoyage import.
- Badge rôle profil public → « Membre ColiGo » (+ suppression `getRoleLabel`).
- États vides marketplace enrichis (CTA de création).

## 10. Limites restantes

- **Profil public (`/users/[id]/public`)** : la section « activité publique »
  affiche encore **soit** les trajets **soit** les colis selon le rôle du profil
  consulté (au lieu des deux). Écart d'affichage **mineur** (pas un blocage, pas
  un terme interdit). **À traiter en petit suivi** (afficher les deux) — non
  bricolé ici (règle « ne pas refaire une section »).
- Fichiers `*.backup*` non modifiés (hors build).
- Rendu pixel final : validation visuelle par le fondateur.

## 11. Référence pour Flutter (pages web = source de vérité)

### 11.1 Navigation mobile recommandée
Barre inférieure / menu : **Accueil · Mes colis · Mes trajets · Messages ·
Compte**. Portefeuille et Notifications accessibles depuis Compte/Accueil.
**Menu identique pour tous** (aucune branche de rôle).

### 11.2 Écrans prioritaires Flutter
1. **Accueil** (hero + badge relationnel « Voyageur - Expéditeur » + 2 CTA :
   Envoyer un colis / Publier un trajet).
2. **Mon espace** (bloc « Actions rapides » : 2 grandes actions *Trouver des
   voyageurs / expéditeurs* + rubans *Envoyer un colis, Publier un trajet, Mes
   réservations, Portefeuille* ; cartes identité/confiance ; cartes bas de page
   légal + compte/sécurité).
3. **Modifier mes informations** (`/account/edit` : prénom, nom, téléphone, pays,
   ville ; email lecture seule).
4. **Mes colis / Mes trajets** (listes + états vides + actions de création).
5. **Mes réservations** (workflow booking → paiement → suivi).
6. **Portefeuille** (gains, versements).
7. **Messages**, **KYC** (vérification d'identité), **Support**.
8. **Résultat paiement** (succès / annulé : icône + message rassurant + retour
   Réservations/Espace).

### 11.3 Composants visuels à reprendre
Cartes premium (rayon ~22-26px, ombre douce, bordure `rgba(210,228,250)`),
boutons pilule (primaire dégradé bleu `#0b6ee8→#0a53c4`), rubans horizontaux
(icône + titre + sous-titre + flèche), badges d'état, empty-states avec CTA.

### 11.4 Règles produit à NE PAS casser dans Flutter
- **Un seul compte** : jamais « créer un compte voyageur/expéditeur », jamais
  demander « êtes-vous expéditeur ou voyageur ? ». `role` = admin vs utilisateur.
- `sender`/`traveler` = **rôles transactionnels** (position dans une réservation),
  jamais des types de comptes.
- **KYC requis** pour publier un trajet / recevoir un payout (garde-fou, pas un
  type de compte).
- **Aucun blocage d'accès par rôle** : le même compte envoie des colis ET publie
  des trajets.
- Séparer **édition profil** (`/account/edit`) et **vérification identité**
  (`/kyc`).
- **Aucune erreur Stripe brute** côté client (messages génériques).

## 12. Builds

web ✅ · backend ✅ · admin ✅.

## 13. Statut

✅ **PHASE 64-G validée.** Web utilisateur figé comme référence : responsive OK,
FR/EN cohérent, états vides propres, erreurs propres, liens valides, **compte
unique renforcé** (6 blocages/branches de rôle corrigés), synthèse Flutter
produite. Une limitation mineure documentée (activité du profil public).
