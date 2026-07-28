# Design system ColiTrip — « Ligne claire »

Fondation UI mobile (PHASE 91-A3). Import unique :

```dart
import 'package:coligo_mobile/shared/design_system/colitrip_design_system.dart';
```

> **Statut migration.** Ce système coexiste temporairement avec les composants
> historiques `Coligo*`. Le thème global de l'app **n'est pas encore basculé** :
> il le sera écran par écran (91-B+). En attendant, la galerie interne applique
> `ColiTripTheme.light` localement.

---

## 1. Concept « Ligne claire »

La **ligne du trajet A→B** est la signature visuelle de ColiTrip
(`ColiTripRouteLine`). Le design est clair, lumineux, calme, précis. La
hiérarchie repose sur **l'espace, la typographie et le contraste** — pas sur
l'ombre ni la décoration.

## 2. Couleur = signal (`ColiTripColors`)

| Rôle | Usage |
|------|-------|
| `brandPrimary` (bleu) | marque + action (boutons primaires, liens) |
| `progressCyan` | **uniquement** mouvement / progression |
| `accentAmber` | gains / attention ponctuelle (jamais tous les montants) |
| `error` (rouge) | actions réellement destructives uniquement |
| `appBackground` | fond neutre clair (jamais bleu saturé) |
| `surfacePrimary` | blanc, **réservé aux surfaces** |
| `ink*` | textes (contraste AA sur blanc) |

Le `ColorScheme` (`ColiTripTheme.lightScheme`) est dérivé d'un seed puis
**corrigé rôle par rôle** — on ne se repose pas sur `fromSeed` seul.

## 3. Typographie (`ColiTripTypography`)

Échelle : `display, screenTitle, sectionTitle, cardTitle, bodyLarge/Medium/Small,
labelLarge/Medium, caption, financialHero, financialInline, otp, status`.

- **Police** : Inter **n'est pas embarquée** (aucun `.ttf` dans le dépôt).
  `fontFamily = null` → fallback système (SF Pro / Roboto), net et premium.
  Pour embarquer Inter : déposer `Inter-{Regular,Medium,SemiBold,Bold}.ttf` dans
  `assets/fonts/` (licence **SIL OFL 1.1**), déclarer la famille dans
  `pubspec.yaml`, puis passer `ColiTripTypography.fontFamily` à `'Inter'`.
- Montants & OTP : **chiffres tabulaires** (`FontFeature.tabularFigures()`).
- Titres alignés à gauche ; capitales réservées à `status`.
- `textScaleFactor` jamais bloqué.

## 4. Espacement & dimensions

`ColiTripSpacing` (échelle 4-pt : 4→56 + sémantiques `screenHMargin`,
`sectionGap`, `cardPadding`, `iconTextGap`). `ColiTripControlSizes`
(`buttonHeight 52`, `fieldHeight 52`, `touchMin 48`, `navBarHeight 64`,
`maxContentWidth 448`).

## 5. Formes & profondeur

`ColiTripRadius` (capsule = action, `card`/`lg` = objet, cercle = avatar).
`ColiTripElevation` : `rest` (filet quasi imperceptible), `floating` (surfaces
détachées). **Interdits** : ombres lourdes, blur/`BackdropFilter` systématique,
glassmorphism. La séparation se fait d'abord par l'espace et le trait
(`ColiTripBorders`).

## 6. Mouvement (`ColiTripMotion`)

`instant/fast/standard/page`, courbes `standardCurve`/`emphasizedCurve`. Respect
de « réduire les animations » via `ColiTripMotion.resolve/reduced(context)`.
Aucune animation complexe imposée dans cette phase.

## 7. Composants

- **Boutons** : `ColiTripPrimaryButton` (aplat bleu), `.brand` (dégradé
  exceptionnel), `Secondary`, `Tertiary`, `Danger`, `IconButton`. États :
  normal / pressed / disabled / loading / icône / pleine largeur.
- **Champs** : `ColiTripTextField`, `SearchField`, `AmountField`, `CodeInput`
  (OTP). Style via `InputDecorationTheme` ; aucun controller imposé.
- **Cartes/surfaces** : `ObjectCard` (objets tangibles), `StatusSurface`
  (tonalité douce), `FinancialSurface`, `Section` (**pas une carte**),
  `ListItem`.
- **Badges** : `StatusBadge` (tonalité + libellé, jamais couleur seule),
  `FilterChip`, `UnreadDot`. Mapping statut→ton séparé de la présentation
  (`ColiTripTone`).
- **Feedback** : `ColiTripBanner.{info,success,warning,error}`,
  `showColiTripSnack`, `EmptyState`, `ErrorState`, `Loader`, `Skeleton`.
  **Jamais d'erreur backend brute** exposée.
- **Trajet** : `ColiTripRouteLine` (horizontal/vertical, longs noms de villes,
  sémantique), `ColiTripTimeline` (générique, sans logique de réservation).
- **Montants/OTP** : `ColiTripAmount` (hero/inline, `gain` = ambre), masquage
  par paramètre ; `ColiTripOtpDisplay`.
- **Navigation** : `ColiTripBottomNav` (barre intégrée légère, pas de capsule
  bleue), `ColiTripScreenHeader` (unifié, sans dégradé, retour + actions).
- **Layout** : `ColiTripContentWrapper` (centré à `maxContentWidth`).

## 8. Pratiques interdites

Dégradés généralisés (réservés au CTA de marque exceptionnel) · glassmorphism ·
ombres lourdes · carte blanche comme conteneur automatique · cyan comme couleur
générique de bouton · ambre automatique sur tous les montants · rouge non
destructif · capitales de phrases · couleurs codées en dur hors `foundations/` ·
mode sombre (hors périmètre).

## 9. Exemple

```dart
ColiTripObjectCard(
  onTap: () {},
  child: Column(children: [
    ColiTripRouteLine(points: [
      ColiTripRoutePoint(label: 'Paris', state: ColiTripNodeState.done),
      ColiTripRoutePoint(label: 'Cotonou', state: ColiTripNodeState.active),
    ]),
    const SizedBox(height: ColiTripSpacing.s16),
    Row(children: [
      const ColiTripStatusBadge(label: 'Payé', tone: ColiTripTone.success),
      const Spacer(),
      const ColiTripAmount(value: '42,50'),
    ]),
  ]),
)
```

## 10. Galerie interne

Route **debug uniquement** `/__ds` (`ColiTripGalleryScreen`), absente du build
release et non liée à la navigation de production (voir `app/router.dart`,
gardes `kDebugMode`). Elle présente palette, typographie, boutons, champs,
cartes, badges, bannières, états, trajet, timeline, montants, OTP, navigation.

## 11. Règles pour les nouveaux écrans

1. Importer le barrel, n'utiliser **que** les tokens/composants ci-dessus.
2. Aucune couleur/valeur codée en dur : passer par `foundations/`.
3. Cartes réservées aux objets métier ; sections via `ColiTripSection`.
4. Textes utilisateur uniquement (jamais d'erreur backend brute).
5. Vérifier contraste, cible ≥ 48 dp, `Semantics` sur icônes seules, textes
   longs FR/EN, et `textScale` élevé dans la galerie avant de livrer.

## 12. Migration des composants `Coligo*`

- **Conservés tels quels** (identifiants techniques) : providers, services,
  modèles, routes — non touchés par cette phase.
- **À envelopper puis remplacer** : `ColigoPrimaryButton`, `ColigoCard`,
  `ColigoBadge`, `ColigoBanner`, `ColigoEmptyState`, `ColigoRouteLine`,
  `PremiumHeader`, `StatusChip` → équivalents `ColiTrip*`.
- **Supprimables plus tard** : une fois tous les écrans migrés et le thème
  global basculé sur `ColiTripTheme`, retirer `app/theme.dart` (`ColiGoTheme`)
  et le barrel `shared/ui/coligo_ui.dart`.
- Le branding **visible** est « ColiTrip » ; les identifiants techniques
  `coligo` (package `coligo_mobile`, scheme `coligo://`) restent inchangés tant
  que leur renommage n'apporte rien et risque de casser le build.
