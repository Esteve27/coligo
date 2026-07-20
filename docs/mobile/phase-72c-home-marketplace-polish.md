# PHASE 72-C — Reproduction fidèle accueil + polish marketplace

**Date :** 2026-07-19 · **Statut :** ✅ validée (analyze 0 erreur, test 35/35).
**Nature :** **UI/UX uniquement**. Aucune route, endpoint, service, provider
**métier** ni logique modifiés. Suite de [`phase-72b`](./phase-72b-visual-polish.md).

## Accueil — reproduction de la référence

Refonte complète de `home_screen.dart` selon la capture client :

- **Top bar blanche** : logo ColiGo (carré dégradé + « Coli**Go** ») à gauche,
  **icône notification** + **avatar** rond à droite.
- **Hero clair** (dégradé bleu très clair) : « Bonjour {Prénom} 👋 », titre fort
  « Envoyez des colis, publiez des trajets. », ligne confiance « Paiement
  sécurisé · Identités vérifiées », **visuel aérien décoratif** (avion, colis,
  cercles translucides — Flutter pur, aucun asset externe).
- ❌ **Toggle « Expéditeur / Voyageur » retiré** (zone encerclée supprimée).
- **Deux grandes cartes d'action** côte à côte, **dégradé bleu / cyan**, icône +
  **bouton rond flèche** : *Envoyer un colis* · *Publier un trajet*.
- **Section Marketplace** : titre à gauche + **« Voir tout »** à droite ; deux
  cartes *Trouver des voyageurs* / *Trouver des expéditeurs*.
- **Accès rapides** : 4 tuiles — *Mes réservations*, *Portefeuille*, *Messages*,
  **Support** (icône **casque orange**).
- **Carte KYC** en bas : *Vérifiez votre identité* + texte court + bouton
  **Vérifier** (dégradé).

**Navigation basse** revue visuellement : barre blanche **arrondie en haut**,
**ombre légère**, icônes sobres, actif bleu (Accueil · Mes colis · Mes trajets ·
Messages · Compte).

> Bascule d'onglets depuis l'accueil (avatar → Compte, tuile → Messages) via un
> **`shellTabProvider` d'état UI** (pas de logique métier, pas de nouvelle route).

## Marketplace — corrections

- **En-tête centré** : nouveau mode `centered` de `ColigoGradientHeader` — titre
  et sous-titre **centrés**, icône au-dessus, **bouton retour toujours en haut à
  gauche** (indépendant du centrage). Appliqué à *Trouver des voyageurs* et
  *Trouver des expéditeurs*.
- **Cartes marketplace** plus denses/lisibles : itinéraire départ → arrivée mis
  en avant, **prix/kg en pastille bleue** à droite, poids à gauche, séparateur
  avant l'action, **bouton d'action pleine largeur** (Réserver / Voir détails).

## Fichiers modifiés

- `app/shell_controller.dart` — **nouveau** (état UI de l'onglet actif).
- `app/main_shell.dart` — nav basse premium + pilotée par `shellTabProvider`.
- `features/home/home_screen.dart` — refonte accueil complète.
- `shared/ui/coligo_layout.dart` — `ColigoGradientHeader` : mode `centered`.
- `features/marketplace/marketplace_screens.dart` — en-têtes centrés.
- `features/trips/widgets/trip_card.dart`, `features/parcels/widgets/parcel_card.dart`
  — hiérarchie + action pleine largeur.

## Non modifié (garanti)
Routes, endpoints, services API, providers métier, auth flow, contrats de
données, backend/web/admin, logique paiement.

## Qualité

| Contrôle | Résultat |
|---|---|
| `flutter analyze` | ✅ 0 erreur |
| `flutter test` | ✅ 35/35 vert |
| `flutter build apk --debug` | ⏸️ non retenté (RAM) |

## Limites restantes
- Visuel aérien = composition d'icônes/formes (pas une illustration dédiée).
- Rendu à **valider visuellement** (Chrome / émulateur) — aucun runtime graphique ici.
- `shellTabProvider` conserve l'onglet entre sessions (comportement mineur).
