# PHASE 72-E — Alignement des headers + accueil plus fidèle

**Date :** 2026-07-20 · **Statut :** ⏳ à valider visuellement (analyze 0 erreur,
test 35/35). **Nature :** **UI/UX Flutter uniquement**. Aucune route, endpoint,
service, provider **métier**, ni logique modifiés. Suite de
[`phase-72d`](./phase-72d-real-apk-visual-redesign.md).

> ⚠️ Working tree conservé : les changements UI des phases 72-C/D non commités
> restent en place. 72-E construit dessus (rien écrasé, rien commité).

## Problème traité

Le haut des écrans n'était pas synchrone : titres décalés par le bouton retour,
centrage horizontal/vertical incohérent d'une famille à l'autre, rubans de
hauteurs disparates. L'accueil restait trop éloigné de la référence.

## 1. Système de header unique **réellement centré** (`coligo_premium_header.dart`)

Refonte de `ColigoPremiumHeader` — **une seule géométrie** pour toute l'app :

- **Titre centré horizontalement pour de vrai** : le bouton retour et les actions
  sont désormais **superposés** (`Stack` + `Align`) sur la barre de nav, au lieu
  d'être dans un `Row` qui poussait le titre. Le bloc titre est centré sur la
  **pleine largeur** du ruban — le retour à gauche ne le décentre plus jamais.
- **Titre centré verticalement** : bloc titre placé dans un `ConstrainedBox`
  (minHeight) + `Center` → réellement centré dans la hauteur du ruban.
- **Barre de nav à hauteur fixe (40)** même quand elle est vide → géométrie
  identique entre familles (mêmes marges, même position du retour).
- **Grand ruban premium** pour les Familles A & B (`minHeight` titre 84), ruban
  cohérent mais plus compact pour la Famille C (`minHeight` 52).
- **Ombre portée douce** sous le ruban + radius bas 28 → rendu premium, séparation
  nette avec le contenu.
- **Aucune icône décorative** (règle conservée).

API publique inchangée (`title`, `subtitle`, `kind`, `actions`, `trailing`) →
**aucun écran appelant à modifier** : la correction est centralisée.

### Familles (mapping `kind`)

| Famille | Écrans | `kind` | Retour | Ruban | Centrage |
|---|---|---|---|---|---|
| **A** — listing/découverte | Trouver voyageurs / expéditeurs | `marketplace` | ✔ gauche | grand | H + V |
| **B** — mes contenus | Mes colis / Mes trajets / Messages | `list` | — (aucun) | grand | H + V |
| **C** — action/formulaire/service | Créer colis/trajet, Support, Portefeuille, Réservations, KYC, Legal, Notifications, Modifier infos, Nouveau ticket | `section` | ✔ gauche | compact cohérent | H + V |

Familles A et B partagent la **même hauteur de ruban**. La Famille C est
harmonisée (même logique, même centrage) mais volontairement plus compacte.

## 2. Accueil plus fidèle (`home_screen.dart`) — Famille D

- **Cartes « Envoyer un colis » / « Publier un trajet »** plus fidèles : icône
  agrandie, **sous-titre ajouté** (« Trouvez un voyageur » / « Rentabilisez vos
  trajets »), hauteur portée à 162, bouton flèche rond conservé, ombre renforcée.
- **Accès rapides** rééquilibrés : tuiles un peu plus hautes, icône agrandie,
  **ombre carte douce** pour un rendu plus premium et homogène.
- **Rythme d'espacement** affiné (top bar → hero → actions) pour une meilleure
  hiérarchie visuelle.
- **Zone encerclée supprimée non réintroduite** : toujours aucun toggle
  « Expéditeur / Voyageur ». Top bar (logo ColiGo, cloche, avatar), hero clair,
  marketplace et carte KYC conservés et intégrés.

## 3. Fichiers modifiés

- `apps/mobile/lib/shared/ui/coligo_premium_header.dart` — header centralisé
  réellement centré (H + V), retour/actions superposés, familles harmonisées.
- `apps/mobile/lib/features/home/home_screen.dart` — cartes d'action avec
  sous-titre, tuiles rééquilibrées, espacement affiné.

Toutes les autres pages (marketplace, colis, trajets, formulaires, support,
portefeuille, réservations, KYC, legal, notifications, messages, compte) héritent
automatiquement du header corrigé — **aucune modification par écran nécessaire**.

## 4. Qualité

| Contrôle | Résultat |
|---|---|
| `flutter analyze` | ✅ 0 erreur / 0 warning |
| `flutter test` | ✅ 35/35 vert |

## Non modifié (garanti)
Routes, endpoints, services API, providers métier, auth flow, contrats de
données, backend/web/admin, paiement/Stripe. **Aucun commit effectué.**

## À faire
- **Validation visuelle** (Chrome / émulateur) avant tout commit.
