# PHASE 72 — Refonte UI/UX mobile premium (alignée web ColiGo)

**Date :** 2026-07-19 · **Statut :** ✅ validée (analyze 0 erreur, test 35/35).
**Nature :** **UI/UX uniquement** — aucune nouvelle fonctionnalité métier, aucun
endpoint modifié, aucune logique API touchée (contrats PHASE 71 intacts).
**Périmètre :** `apps/mobile/**` + docs. Web/admin/backend lus en référence seule.

Réf. : [`phase-71-mobile-qa.md`](./phase-71-mobile-qa.md) ·
[`mobile-roadmap.md`](./mobile-roadmap.md).

---

## 1. Objectifs visuels

Passer d'un rendu « Flutter brut » à une interface **premium cohérente avec le
web ColiGo** : dégradé bleu → cyan, fond bleu très clair, cartes blanches
arrondies à ombres douces, bordures bleu pâle, hiérarchie typographique forte,
badges propres, états vides soignés, formulaires structurés.

**Tokens repris du web** (`apps/web/src/app/globals.css`) : `--primary #1565c0`,
`--secondary #00b8d4`, dégradé bleu → cyan (`#0869d3 → #05b8ca`), `--bg #eef4fb`,
`--border #dce9f8`, ombres douces, rayons généreux, boutons pilule.

---

## 2. Design system mobile créé (`lib/shared/ui/`)

Composants réutilisables (barrel `coligo_ui.dart`) pour ne plus styliser chaque
page à la main :

| Composant | Rôle |
|---|---|
| `ColigoGradientHeader` | En-tête dégradé bleu → cyan (titre, sous-titre, retour, actions, icône) |
| `ColigoAuthHeader` | En-tête dégradé des écrans d'auth (logo + titre) |
| `ResponsiveCenter` | Largeur de contenu **bornée & centrée** (desktop/Chrome), plein écran mobile |
| `ColigoSectionCard` | Carte blanche arrondie (bordure + ombre douce), tappable |
| `ColigoActionCard` | Grande carte d'action (icône tintée + titre + sous-titre + chevron) |
| `ColigoListTileCard` | Tuile de menu (icône + label + chevron) |
| `ColigoMetricCard` | Carte métrique (valeur forte + libellé + icône) — wallet |
| `ColigoPrimaryButton` | CTA **dégradé** avec état de chargement intégré |
| `ColigoSecondaryButton` | Bouton blanc bordé (option danger) |
| `ColigoStatusBadge` | Badge de statut premium + `fromStatus()` (tonalité auto) |
| `ColigoInfoBanner` | Bandeau info/avertissement/succès |
| `ColigoEmptyState` | État vide premium (halo dégradé + CTA) |
| `ColigoRouteLine` | Ligne d'itinéraire « départ → arrivée » (puces + flèche) |
| `ColigoSectionTitle` | Petit titre de section en capitales |

Les widgets partagés existants ont été **redirigés** vers le design system sans
changer leur API : `EmptyStateView` → `ColigoEmptyState`, `StatusChip` →
`ColigoStatusBadge`, `ErrorStateView`/`LoadingView` restylés. → tous les écrans
en profitent automatiquement.

---

## 3. Thème global (`app/theme.dart`)

Réécrit et enrichi : palette web-alignée + dégradé signature + ombres (`cardShadow`,
`brandShadow`) + tokens de rayon/espacement + `maxContentWidth`. Thèmes de
composants ajoutés/renforcés : `AppBar`, `Card`, `FilledButton`, `OutlinedButton`,
`TextButton`, `FloatingActionButton`, `NavigationBar` (sélection colorée),
`SnackBar` (flottant), `Chip`, `Divider`, `InputDecoration` (fond doux, focus
bleu, rayons 14, icônes préfixe).

**Largeur responsive globale** : `MaterialApp.builder` enveloppe chaque route
dans `ResponsiveCenter` (max 600 px, centré) sur fond ColiGo → lisible sur Chrome
desktop / grande tablette, plein écran sur mobile, **pas d'overflow horizontal**.

---

## 4. Écrans redesignés

| Écran | Refonte |
|---|---|
| **Accueil** | Hero dégradé (salutation, slogan, pastille confiance) + cartes d'action marketplace + CTA Envoyer/Publier + carte KYC/confiance |
| **Compte** | En-tête profil dégradé (avatar, nom, email, badge KYC) + sections groupées (Compte · Activité · Aide) en tuiles + déconnexion discrète |
| **Mes colis / Mes trajets** | En-tête dégradé + cartes enrichies (icône, itinéraire visuel, badges, méta) + état vide premium + FAB |
| **Créer colis / trajet** | Champs en carte, inputs premium (icônes, focus), CTA dégradé, sections conservées |
| **Marketplace (voyageurs/expéditeurs)** | En-tête dégradé + barre de filtres épurée + cartes pro + bouton Réserver premium |
| **Réservations / détail / timeline** | En-tête dégradé, cartes réservation avec itinéraire + badges, timeline conservée |
| **Messages / conversation** | En-tête dégradé, tuiles conversation en cartes (avatar, aperçu, badge non-lus), bulles |
| **Wallet** | En-tête dégradé + solde proéminent + 4 cartes métriques + bandeau lecture seule + transactions en cartes |
| **Notifications** | En-tête dégradé + action « tout lire » + cartes lu/non-lu + état vide premium |
| **KYC** | Carte statut colorée + bandeau info (soumission web) |
| **Support / Nouveau ticket** | En-tête dégradé + tickets en cartes + formulaire premium + CTA dégradé |
| **Cadre légal** | En-tête dégradé + bandeau d'avertissement MVP + sections en cartes |
| **Connexion / Inscription** | En-tête dégradé (logo), champs en carte avec icônes, CTA dégradé |

---

## 5. Éléments repris / adaptés du web ColiGo

- Dégradé **bleu → cyan** (hero, CTA, en-têtes).
- Fond bleu très clair, cartes blanches, **bordures bleu pâle**, ombres douces.
- Boutons **pilule** (primaire dégradé, secondaire blanc bordé).
- Pastilles/badges arrondis, pastille « Voyageur · Expéditeur », badge identité.
- Hiérarchie : titres forts, sous-titres doux, sections en capitales.

Adapté au mobile (pas de copie pixel) : navigation basse Material, headers avec
safe-area, largeur bornée pour le rendu Chrome.

---

## 6. Accessibilité & responsive

- Contrastes : texte fort `#0C2340` sur blanc, blanc sur dégradé, muted `#667085`.
- Cibles tactiles : boutons ≥ 46–54 px, tuiles confortables.
- Icônes toujours accompagnées de texte (badges, métriques, actions).
- Labels de formulaire clairs + icônes préfixe ; messages d'erreur sous les champs.
- **Largeur bornée 600 px** centrée ⇒ pas de champs géants ni d'overflow sur desktop.

---

## 7. Nettoyage

- Suppression du code mort : `shared/widgets/button_spinner.dart`,
  `shared/widgets/placeholder_screen.dart` (remplacés par le design system) et la
  chaîne i18n `comingSoon`.
- Factorisation de la ligne d'itinéraire et de l'en-tête d'auth en composants partagés.

## 8. Ce qui n'a **pas** changé (garanti)

- **Endpoints / services / providers** : identiques (aucune modification).
- **Navigation / routes** : identiques (mêmes chemins, mêmes gardes).
- **Validation métier** des formulaires : inchangée.
- Backend / web / admin / Stripe / migrations : **non touchés**.

---

## 9. Qualité

| Contrôle | Commande (`apps/mobile`) | Résultat |
|---|---|---|
| Dépendances | `flutter pub get` | ✅ OK (aucune dépendance ajoutée) |
| Analyse statique | `flutter analyze` | ✅ **0 erreur** |
| Tests | `flutter test` | ✅ **35/35 vert** |
| Build APK debug | `flutter build apk --debug` | ⏸️ **non retenté** (RAM machine — phase dédiée) |

---

## 10. Screenshots à vérifier manuellement (test visuel)

À contrôler dans Chrome (`flutter run -d chrome --dart-define=API_BASE_URL=...`)
ou émulateur Android :
1. Accueil (hero dégradé + cartes + CTA).
2. Connexion / Inscription (en-tête dégradé, champs en carte).
3. Compte (en-tête profil + sections groupées).
4. Mes colis / Mes trajets (cartes + état vide premium).
5. Créer un colis / trajet (formulaire + CTA dégradé).
6. Marketplace voyageurs/expéditeurs (filtres + cartes + Réserver).
7. Réservations + détail (timeline).
8. Messages + conversation (cartes + bulles).
9. Wallet (solde + métriques).
10. Notifications / KYC / Support / Nouveau ticket / Legal.
11. Rendu **large écran Chrome** : contenu centré, pas d'overflow.

---

## 11. Limites restantes

- Rendu à **valider visuellement** (aucun runtime graphique dans cet environnement).
- Pas de mode sombre (clair uniquement, comme le web).
- Pas de skeletons animés (spinner sobre) — amélioration possible ultérieure.
- Build APK toujours dépendant de la RAM machine (non retenté).
