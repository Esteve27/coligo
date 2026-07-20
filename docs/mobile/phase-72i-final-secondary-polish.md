# PHASE 72-I — Final polish des pages secondaires

**Date :** 2026-07-20 · **Statut :** ⏳ à valider visuellement (analyze 0 erreur,
test 35/35). **Nature :** **UI/UX Flutter uniquement**. Aucune route, endpoint,
service, provider **métier**, ni logique modifiés. Suite de
[`phase-72h`](./phase-72h-other-pages-visual-redesign.md).

> ⚠️ Working tree conservé : rien écrasé, rien commité. Accueil (72-G) non
> modifié : pas de toggle, pas d'overflow. Headers centrés (72-E) préservés.

## Objectif
Dernière vraie passe de finition sur les pages secondaires pour un rendu
« application mobile premium finale ».

## 1. Ligne d'itinéraire refondue en **deux lignes** (`coligo_route_line.dart`)

Le point le plus visible. Avant : une seule ligne comprimée qui **tronquait les
villes** et une chip avion trop encombrante. Après :

- **Disposition verticale** : *Départ* en haut, *Arrivée* en bas → chaque ville
  dispose de **toute la largeur** de la carte (troncature quasi supprimée).
- **Rail central** : puce bleue (départ), trait **pointillé vertical**
  (CustomPaint) + chip avion compacte (24 px, pointant vers le bas), puce cyan
  (arrivée).
- Petits intitulés `DÉPART` / `ARRIVÉE` en majuscules douces au-dessus de chaque
  ville. Prix / poids / date / statut des cartes restent inchangés et clairs.

Réutilisée par **cartes colis, trajets et réservations** → gain partout.

## 2. États vides moins « perdus » (`coligo_empty.dart` + écrans)

- État vide **remonté** (alignement `-0.35` → `-0.55`, proche du header).
- Nouveau paramètre **`hint`** : petite **carte explicative** (icône ampoule +
  texte doux) sous le CTA, pour occuper l'espace utilement sans surcharge.
- `hint` ajouté sur : **Mes colis, Mes trajets, Notifications, Messages,
  Réservations** (chacun avec une explication contextuelle FR/EN).

## 3. Support beaucoup moins vide (`support_screen.dart`)

Page enrichie d'un **bloc d'aide informatif** (UI seule, aucune logique métier) :

- Bandeau **« Besoin d'aide ? »** (dégradé clair + icône bouée).
- Carte **« Sujets fréquents »** : Compte et profil · Réservation et suivi ·
  Paiement et KYC — chaque ligne ouvre le formulaire de ticket **existant**.
- Section **« Mes tickets »** : liste des tickets, ou **carte compacte** avec CTA
  quand il n'y en a aucun (plus de grand vide). FAB conservé quand des tickets
  existent (un seul CTA selon le contexte).

## 4. Portefeuille enrichi (`wallet_screen.dart`)

- Nouvelle section **« Comment fonctionnent vos gains »** : 3 étapes (séquestre →
  livraison → versement) en carte premium. **UI informative seule** — aucune
  action de retrait/paiement ajoutée.
- Espacement des blocs affiné (métriques → explication → note → transactions).

## 5. Formulaires moins « bruts » (labels + espacement)

- Nouveau composant design system **`ColigoFieldSectionLabel`** (barre d'accent
  dégradé + texte fort) → titres de section plus visibles.
- **Créer un colis** : sections « Détails du colis », « Itinéraire »,
  « Destinataire & valeur ». **Créer un trajet** : « Itinéraire », « Dates &
  capacité ».
- **Bouton principal rapproché** de la carte (gaps 20/24 → 16) sur Créer un
  colis, Créer un trajet, Modifier mes informations. Toute la **validation
  existante conservée**.

## 6. Headers (non régressés)
Système 72-E intact (titres centrés H+V, retour qui ne décentre pas). La
différenciation par famille passe par les **sous-titres** déjà distincts
(découverte / personnel / informations / action).

## 7. Fichiers modifiés

- `apps/mobile/lib/shared/ui/coligo_route_line.dart` — itinéraire deux lignes.
- `apps/mobile/lib/shared/ui/coligo_empty.dart` — état vide remonté + `hint`.
- `apps/mobile/lib/shared/ui/coligo_layout.dart` — `ColigoFieldSectionLabel`.
- `apps/mobile/lib/shared/widgets/state_views.dart` — passe `hint`.
- `apps/mobile/lib/features/support/support_screen.dart` — bloc d'aide + sujets.
- `apps/mobile/lib/features/wallet/wallet_screen.dart` — « Comment ça marche ».
- `apps/mobile/lib/features/parcels/parcels_screen.dart` — hint empty.
- `apps/mobile/lib/features/trips/trips_screen.dart` — hint empty.
- `apps/mobile/lib/features/notifications/notifications_screen.dart` — hint empty.
- `apps/mobile/lib/features/messages/messages_screen.dart` — hint empty.
- `apps/mobile/lib/features/bookings/bookings_screen.dart` — hint empty.
- `apps/mobile/lib/features/parcels/create_parcel_screen.dart` — labels + gap.
- `apps/mobile/lib/features/trips/create_trip_screen.dart` — labels + gap.
- `apps/mobile/lib/features/account/edit_account_screen.dart` — gap bouton.

## 8. Qualité

| Contrôle | Résultat |
|---|---|
| `flutter analyze` | ✅ 0 erreur / 0 warning |
| `flutter test` | ✅ 35/35 vert |

## Non modifié (garanti)
Routes, endpoints, services API, providers métier, auth flow, contrats de
données, backend/web/admin, paiement/Stripe, accueil 72-G, headers 72-E, bottom
navigation. **Aucun commit effectué.**

## À faire
- **Validation visuelle** (Chrome / émulateur) avant tout commit.
