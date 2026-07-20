# PHASE 72-G — Correction stricte Accueil (sans toggle + overflow supprimé)

**Date :** 2026-07-20 · **Statut :** ⏳ à valider visuellement (analyze 0 erreur,
test 35/35). **Nature :** **UI/UX Flutter uniquement**. Aucune route, endpoint,
service, provider **métier**, ni logique modifiés. Suite de
[`phase-72e`](./phase-72e-header-alignment.md).

> ⚠️ Working tree conservé : rien écrasé, rien commité. 72-G corrige uniquement
> l'écran Accueil.

## Problèmes traités

1. **Bug rouge `BOTTOM OVERFLOWED BY 5.0 PIXELS`** sous la tuile « Mes
   réservations » (section Accès rapides).
2. **Toggle « Expéditeur / Voyageur »** réintroduit par erreur dans le hero →
   doit être **totalement supprimé** (ColiGo = compte unique).
3. Accueil pas encore assez fidèle à la référence + proportions à corriger.

## 1. Suppression totale du toggle Expéditeur / Voyageur

- Suppression des widgets `_RoleToggle` et `_RoleSegment` et de l'état local
  `_role`.
- `_HeroCard` reconverti en **`StatelessWidget`** (plus aucun état) : le hero
  n'affiche plus que salutation + titre + gage de confiance + visuel aérien.
- **Aucun espace vide** laissé à la place : le `Column`/`SizedBox(height: 18)`
  qui portait le toggle a été retiré ; le hero est de nouveau un simple `Row`
  (texte à gauche, illustration à droite) centré verticalement.

Contenu final du hero :
- « Bonjour {prénom} 👋 » (bilingue FR/EN, prénom issu de la session) ;
- « Envoyez des colis, publiez des trajets. » ;
- « Paiement sécurisé · Identités vérifiées » ;
- illustration avion / route pointillée / pin / colis 3D à droite.

## 2. Correction définitive de l'overflow (Accès rapides)

Cause : la tuile faisait `height: 96` alors que icône (42) + espace (9) + label
sur 2 lignes dépassait la hauteur utile → débordement de ~5 px.

Corrections dans `_QuickTile` :
- **Hauteur portée à 110** (marge suffisante pour un label sur 2 lignes).
- Label enveloppé dans un **`Flexible`** + `Column(mainAxisSize: min)` → le texte
  ne peut plus forcer un débordement.
- `maxLines: 2` + `TextOverflow.ellipsis` conservés, `height` de ligne 1.15.
- Padding horizontal réduit (6 → 4) pour laisser respirer les labels longs.

Résultat : **aucun `RenderFlex overflow`**, les 4 tuiles ont la **même hauteur**,
la **même largeur** (`Expanded`), icône et texte centrés.

## 3. Section Accès rapides propre et premium

4 tuiles équilibrées, icônes centrées, texte centré, ombre carte douce :

| Tuile | Icône | Couleur |
|---|---|---|
| Mes réservations | `calendarCheck` | bleu primaire |
| Portefeuille | `wallet` | cyan secondaire |
| Messages | `messageSquare` | bleu primaire |
| Support | `headset` | **orange (accent)** |

## 4. Fidélité + proportions

Structure conservée et fidèle à la référence :
top bar (logo ColiGo · cloche + avatar) → hero clair → deux grandes cartes
**Envoyer un colis / Publier un trajet** (illustration verre + flèche ronde) →
**Marketplace** + « Voir tout » avec **deux cartes** (Trouver des voyageurs /
expéditeurs) → **Accès rapides** → carte **KYC** (bouclier en halo, bouton
« Vérifier » contour) → bottom navigation.

## 5. Fichiers modifiés

- `apps/mobile/lib/features/home/home_screen.dart` — toggle supprimé, hero
  redevenu `StatelessWidget`, tuiles Accès rapides sans overflow.

Aucun autre fichier touché (headers PHASE 72-E intacts, bottom nav intacte).

## 6. Qualité

| Contrôle | Résultat |
|---|---|
| `flutter analyze` | ✅ 0 erreur / 0 warning |
| `flutter test` | ✅ 35/35 vert |

## Non modifié (garanti)
Routes, endpoints, services API, providers métier, auth flow, contrats de
données, backend/web/admin, paiement/Stripe, headers PHASE 72-E, bottom
navigation. **Aucun commit effectué.**

## À faire
- **Validation visuelle** (Chrome / émulateur) : confirmer l'absence du bandeau
  rouge d'overflow et la fidélité à la référence avant tout commit.
