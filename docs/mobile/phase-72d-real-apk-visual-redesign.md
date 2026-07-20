# PHASE 72-D — Système de headers synchronisé + accueil premium (code réel APK)

**Date :** 2026-07-19 · **Statut :** ✅ validée (analyze 0 erreur, test 35/35).
**Nature :** **UI/UX Flutter réel** (pas de maquette). Aucune route, endpoint,
service, provider **métier** ni logique modifiés.

> ⚠️ Working tree initial **non vide** : contenait les changements UI **PHASE
> 72-C** non commités (accueil, marketplace, cartes, `main_shell`, header,
> `shell_controller`). Ils appartiennent à la phase UI en cours ; 72-D construit
> dessus (rien écrasé).

## 1. Système de headers unique et synchronisé

Nouveau composant `shared/ui/coligo_premium_header.dart` → **`ColigoPremiumHeader`**
avec 3 variantes **partageant la même géométrie** (largeur, radius bas 26, marges,
position du retour haut-gauche, typographie) :

- **`list`** — onglets (Mes colis / Mes trajets / Messages) : pas de retour, titre
  à gauche + sous-titre court, **aucune icône**.
- **`section`** — pages secondaires (Portefeuille, Réservations, Support, KYC,
  Legal, Notifications, formulaires) : retour haut-gauche, titre à gauche,
  sous-titre optionnel, **aucune icône décorative**.
- **`marketplace`** — **titre + sous-titre parfaitement centrés**, retour
  haut-gauche, **aucune icône flottante au-dessus du titre**, bloc court.

`ColigoHeaderIconButton` gère les actions rondes (ex. « tout marquer comme lu »).
L'ancien `ColigoGradientHeader` (+ `ColigoHeaderAction`) a été **supprimé** : plus
qu'un seul système de header dans toute l'app.

Toutes les icônes de header « décoratives » qui déséquilibraient le titre ont été
**retirées** (colis, avion, cloche, casque, balance, portefeuille…).

## 2. Accueil réellement recodé (`home_screen.dart`)

- **Top bar blanche** : logo « Coli**Go** » à gauche, cloche + avatar à droite.
- **Hero clair** (bleu très pâle) : titre « Envoyez des colis, publiez des
  trajets. » + ligne confiance « Paiement sécurisé · Identités vérifiées » +
  **visuel aérien Flutter pur** (avion, colis, cercles). **Greeting retiré**
  (n'alourdit plus la page). **Aucun toggle Expéditeur / Voyageur.**
- **Deux grandes cartes** dégradé bleu/cyan (Envoyer un colis / Publier un
  trajet) avec grosse icône + **bouton rond flèche**.
- **Section Marketplace** : « Marketplace » à gauche, **« Voir tout »** à droite ;
  deux cartes blanches (voyageurs / expéditeurs).
- **Accès rapides** : Mes réservations · Portefeuille · Messages · **Support
  (casque orange)**.
- **Carte KYC** : Vérifiez votre identité + bouton **Vérifier**.
- **Bottom nav** blanche, arrondie en haut, ombre légère, actif bleu.

## 3. Marketplace

- En-têtes `marketplace` : **titre/sous-titre centrés**, retour haut-gauche,
  **plus d'icône flottante**.
- Filtres alignés proprement sous le header (Départ / Arrivée).
- Cartes : route départ → arrivée lisible, statut en haut-droite, **prix en
  pastille**, poids/date placés, **bouton d'action pleine largeur** (séparateur
  avant l'action).

## 4. Listes vides (Mes colis / Mes trajets / Support)

- En-têtes synchronisés (variante `list`), **sans icône coin**.
- État vide **remonté dans le tiers supérieur** (`ColigoEmptyState`) → moins
  « perdu » dans un grand vide.
- **FAB dédupliqué** (uniquement si la liste est remplie).

## 5. Portefeuille / Support / Compte

- Portefeuille & Support : header `section` synchronisé, retour cohérent.
- Compte : hero profil conservé (hub), cartes groupées.

## 6. Formulaires (Créer colis/trajet, Modifier infos, Nouveau ticket)

- **Header `section` synchronisé** (retour propre, titre + sous-titre) au lieu
  d'un `AppBar` isolé.
- Carte de formulaire conservée, bouton principal dégradé.

## 7. Responsive

- **Largeur de contenu ramenée à ≈ 448 px** (`ColiGoTheme.maxContentWidth`) → vrai
  rendu téléphone premium, centré sur desktop Chrome, moins de blocs trop larges
  et de grands vides.

## 8. Qualité

| Contrôle | Résultat |
|---|---|
| `flutter analyze` | ✅ 0 erreur |
| `flutter test` | ✅ 35/35 vert |
| `flutter build apk --debug` | ⏸️ non lancé (non demandé / RAM) |

## Non modifié (garanti)
Routes, endpoints, services API, providers métier, auth flow, contrats de
données, backend/web/admin, paiement/Stripe.

## Limites restantes
- Visuel aérien = composition d'icônes/formes (pas d'illustration dédiée).
- Rendu à **valider visuellement** (Chrome / émulateur).
- Compte garde un header « hero profil » distinct (hub), volontairement.
