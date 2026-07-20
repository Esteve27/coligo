# PHASE 72-H — Refonte visuelle réelle des autres pages

**Date :** 2026-07-20 · **Statut :** ⏳ à valider visuellement (analyze 0 erreur,
test 35/35). **Nature :** **UI/UX Flutter uniquement**. Aucune route, endpoint,
service, provider **métier**, ni logique modifiés. Suite de
[`phase-72g`](./phase-72g-home-final-fix.md).

> ⚠️ Working tree conservé : rien écrasé, rien commité. L'accueil corrigé en
> 72-G n'est **pas** modifié (aucune régression : pas de toggle, pas d'overflow).

## Problème traité

Après 72-G, l'accueil était bon mais les **autres écrans « ne changeaient pas
assez »**. Les hauts de page et les cartes restaient trop plats. 72-H applique
des corrections **réelles et visibles**, pas seulement « le composant partagé
corrige tout ».

## 1. Header partagé enrichi (`coligo_premium_header.dart`) — visible partout

Le ruban dégradé de **tous** les écrans (Familles A/B/C/D : marketplace, mes
colis/trajets, messages, formulaires, support, portefeuille, notifications, KYC,
legal, réservations, édition profil) gagne une **texture premium** :

- **Bulles translucides** (cercles blancs `alpha 0.08`) en fond du ruban, via
  `ClipRRect` + `Stack` → profondeur et relief, comme le hero web. Ce ne sont
  **pas des icônes décoratives** (règle 72-E respectée) mais une texture de fond.
- Géométrie, centrage H+V du titre, bouton retour superposé et hauteurs par
  famille **inchangés** (acquis 72-E préservés). Ombre portée conservée.

Un seul fichier touché → **toutes** les pages qui l'utilisent changent réellement.

## 2. Ligne d'itinéraire refondue (`coligo_route_line.dart`) — toutes les cartes

`ColigoRouteLine` est réutilisée par les cartes **colis**, **trajets** et
**réservations**. Refonte complète :

- Encadré doux (`surfaceSoft` + bordure) pour détacher l'itinéraire.
- **Puces colorées** (départ bleu / arrivée cyan) avec halo.
- **Connecteur central** : trait **pointillé** (CustomPainter) + **chip avion**
  circulaire en verre → lecture « départ → arrivée » beaucoup plus premium.
- Libellés alignés start/end, ellipsis conservé (aucun overflow).

## 3. Marketplace (`marketplace_screens.dart`)

- **Barre de filtres** transformée en **carte blanche premium** (bordure + ombre)
  avec en-tête « Filtrer par pays » + icône, au lieu de deux dropdowns nus posés
  sur le fond. Titres marketplace déjà centrés (header partagé).

## 4. Cartes colis / trajets (`parcel_card.dart`, `trip_card.dart`)

- **Tuile-icône** agrandie (40→44) avec **dégradé bleu→cyan** doux et radius 14.
- Bénéficient de la **nouvelle ligne d'itinéraire** (point 2) → route lisible,
  prix/poids/statut/date mieux hiérarchisés, moins de vide.

## 5. Compte (`account_screen.dart`)

- L'en-tête profil (ruban dédié, pas le header partagé) reçoit la **même texture
  de bulles** → cohérence premium avec le reste de l'app. Sections et groupes
  inchangés (déjà propres).

## 6. Écrans hérités automatiquement (via 1 et 2)

Mes colis, Mes trajets, Messages, Réservations, Support, Portefeuille,
Notifications, KYC, Cadre légal, Créer un colis/trajet, Nouveau ticket, Modifier
mes informations, Trouver des voyageurs/expéditeurs : **tous** reçoivent le
header enrichi ; les écrans à cartes d'itinéraire reçoivent la nouvelle route.

## 7. Accueil (non modifié — vérifié)

Pas de toggle Expéditeur/Voyageur, pas d'overflow rouge, accès rapides propres,
Support visible, bottom nav propre. `home_screen.dart` **non touché**.

## 8. Fichiers modifiés

- `apps/mobile/lib/shared/ui/coligo_premium_header.dart` — texture premium.
- `apps/mobile/lib/shared/ui/coligo_route_line.dart` — itinéraire refondu.
- `apps/mobile/lib/features/marketplace/marketplace_screens.dart` — filtres en carte.
- `apps/mobile/lib/features/trips/widgets/trip_card.dart` — tuile-icône dégradé.
- `apps/mobile/lib/features/parcels/widgets/parcel_card.dart` — tuile-icône dégradé.
- `apps/mobile/lib/features/account/account_screen.dart` — texture header profil.

## 9. Qualité

| Contrôle | Résultat |
|---|---|
| `flutter analyze` | ✅ 0 erreur / 0 warning |
| `flutter test` | ✅ 35/35 vert |

## Non modifié (garanti)
Routes, endpoints, services API, providers métier, auth flow, contrats de
données, backend/web/admin, paiement/Stripe, acquis headers 72-E, accueil 72-G,
bottom navigation. **Aucun commit effectué.**

## À faire
- **Validation visuelle** (Chrome / émulateur) avant tout commit.
