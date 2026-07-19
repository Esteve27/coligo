# PHASE 72-B — Visual polish mobile premium (corrections ciblées)

**Date :** 2026-07-19 · **Statut :** ✅ validée (analyze 0 erreur, test 35/35).
**Nature :** **UI/UX uniquement** — aucune route, aucun endpoint, aucune logique
métier modifiés. Suite de [`phase-72`](./phase-72-mobile-ui-ux-premium.md).

## Problèmes corrigés

1. **Accueil trop vide** → home enrichie : hero + **barre de publication
   flottante** (Envoyer un colis / Publier un trajet) qui chevauche le hero,
   section marketplace, **grille d'accès rapides** (Réservations · Portefeuille ·
   Notifications · Support), carte confiance/KYC. Dense mais aérée.
2. **Support peu visible** → ajouté dans la **grille d'accès rapides de
   l'accueil** (+ toujours dans Compte). Trouvable en un tap depuis l'accueil.
3. **Actions dupliquées (FAB + contenu)** → le **FAB n'apparaît plus que si la
   liste est remplie** ; à l'état vide, seul le CTA de l'empty state s'affiche.
   Un seul appel à l'action par contexte (Mes colis, Mes trajets, Support).
4. **Boutons retour mal placés (Portefeuille…)** → en-tête retravaillé : **le
   bouton retour est toujours en haut à gauche, sur sa propre ligne de nav** ;
   le titre vient en dessous. Placement homogène sur tous les écrans à en-tête
   dégradé.
5. **Répétition de structure** → variété des en-têtes :
   - Hero plein (Accueil, Compte, Auth) ;
   - En-tête dégradé complet (onglets : Mes colis/trajets/messages, marketplace,
     wallet) ;
   - En-tête dégradé **compact** (écrans depuis le Compte : réservations,
     notifications, support, KYC, légal) ;
   - Formulaires/détails en **AppBar léger** (moins lourd).
   KYC harmonisé (AppBar → en-tête dégradé compact).

## Autres améliorations

- **Formulaires moins « bloc brut »** : champs regroupés dans une
  `ColigoSectionCard` (Créer colis, Créer trajet, Modifier mes infos,
  Nouveau ticket).
- En-tête : espacement des actions corrigé (plus de décalage à droite).

## Fichiers modifiés

- `shared/ui/coligo_layout.dart` — `ColigoGradientHeader` retravaillé (nav row +
  back top-left + variante compacte).
- `features/home/home_screen.dart` — refonte enrichie + accès support.
- `features/parcels/parcels_screen.dart`, `features/trips/trips_screen.dart`,
  `features/support/support_screen.dart` — FAB conditionnel + en-tête compact.
- `features/bookings/bookings_screen.dart`, `features/notifications/notifications_screen.dart`,
  `features/legal/legal_screen.dart`, `features/kyc/kyc_screen.dart` — en-têtes harmonisés.
- `features/parcels/create_parcel_screen.dart`, `features/trips/create_trip_screen.dart`,
  `features/account/edit_account_screen.dart`, `features/support/create_ticket_screen.dart`
  — champs en carte.

## Qualité

| Contrôle | Résultat |
|---|---|
| `flutter analyze` | ✅ 0 erreur |
| `flutter test` | ✅ 35/35 vert |
| `flutter build apk --debug` | ⏸️ non retenté (RAM) |

## Non modifié (garanti)
Routes, endpoints, services, providers, validation métier, auth flow, contrats de
données, backend/web/admin. À valider visuellement (Chrome / émulateur).
