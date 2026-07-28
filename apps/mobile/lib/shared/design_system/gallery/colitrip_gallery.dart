import 'package:flutter/material.dart';

import '../colitrip_design_system.dart';

/// Galerie interne du design system ColiTrip (PHASE 91-A3).
///
/// Outil de **validation visuelle** : tokens + composants, états, textes longs,
/// FR/EN, tailles de texte. Aucune donnée backend, aucune dépendance métier.
///
/// Accès : route interne `/__ds`, **debug uniquement** (voir `router.dart`).
/// Cet écran applique lui-même [ColiTripTheme.light] (le thème global n'est
/// pas encore basculé).
class ColiTripGalleryScreen extends StatefulWidget {
  const ColiTripGalleryScreen({super.key});

  @override
  State<ColiTripGalleryScreen> createState() => _ColiTripGalleryScreenState();
}

class _ColiTripGalleryScreenState extends State<ColiTripGalleryScreen> {
  final _codeController = TextEditingController(text: '482913');
  bool _filterSelected = true;
  bool _obscureAmount = false;
  bool _loadingButton = false;

  @override
  void dispose() {
    _codeController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    // La galerie applique le nouveau thème localement.
    return Theme(
      data: ColiTripTheme.light,
      child: Builder(
        builder: (context) => Scaffold(
          body: SafeArea(
            child: ColiTripContentWrapper(
              child: ListView(
                padding: const EdgeInsets.only(bottom: ColiTripSpacing.s48),
                children: [
                  ColiTripScreenHeader(
                    title: 'Design system',
                    subtitle: 'Ligne claire — galerie interne',
                    onBack: Navigator.of(context).canPop()
                        ? () => Navigator.of(context).maybePop()
                        : null,
                  ),
                  _section('Palette', _palette()),
                  _section('Typographie', _typography()),
                  _section('Boutons', _buttons()),
                  _section('Champs', _fields()),
                  _section('Cartes & surfaces', _cards()),
                  _section('Badges & chips', _badges()),
                  _section('Bannières', _banners()),
                  _section('États système', _states()),
                  _section('Ligne de trajet', _routes()),
                  _section('Timeline', _timeline()),
                  _section('Montants & OTP', _financial()),
                  _section('Navigation', _navigation()),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _section(String title, Widget child) => Padding(
        padding: const EdgeInsets.only(
          top: ColiTripSpacing.sectionGap,
          bottom: ColiTripSpacing.s8,
        ),
        child: ColiTripSection(title: title, child: child),
      );

  // --- Palette ---
  Widget _palette() {
    const swatches = <(String, Color)>[
      ('brandPrimary', ColiTripColors.brandPrimary),
      ('primaryPressed', ColiTripColors.brandPrimaryPressed),
      ('progressCyan', ColiTripColors.progressCyan),
      ('accentAmber', ColiTripColors.accentAmber),
      ('success', ColiTripColors.success),
      ('warning', ColiTripColors.warning),
      ('error', ColiTripColors.error),
      ('inkPrimary', ColiTripColors.inkPrimary),
      ('inkSecondary', ColiTripColors.inkSecondary),
      ('borderStrong', ColiTripColors.borderStrong),
      ('appBackground', ColiTripColors.appBackground),
      ('surfaceSecondary', ColiTripColors.surfaceSecondary),
    ];
    return Wrap(
      spacing: ColiTripSpacing.s12,
      runSpacing: ColiTripSpacing.s12,
      children: [
        for (final s in swatches)
          SizedBox(
            width: 96,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  height: 48,
                  decoration: BoxDecoration(
                    color: s.$2,
                    borderRadius: ColiTripRadius.smAll,
                    border: ColiTripBorders.allSubtle,
                  ),
                ),
                const SizedBox(height: ColiTripSpacing.s4),
                Text(s.$1, style: ColiTripTypography.caption),
              ],
            ),
          ),
      ],
    );
  }

  // --- Typographie ---
  Widget _typography() {
    return const Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text('Display', style: ColiTripTypography.display),
        Text('Titre d’écran', style: ColiTripTypography.screenTitle),
        Text('Titre de section', style: ColiTripTypography.sectionTitle),
        Text('Titre de carte', style: ColiTripTypography.cardTitle),
        Text('Body large — texte courant lisible.',
            style: ColiTripTypography.bodyLarge),
        Text('Body medium — secondaire.', style: ColiTripTypography.bodyMedium),
        Text('Caption / légende', style: ColiTripTypography.caption),
        Text('1 234,56 €', style: ColiTripTypography.financialHero),
      ],
    );
  }

  // --- Boutons ---
  Widget _buttons() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ColiTripPrimaryButton(
          label: 'Action principale',
          icon: Icons.send,
          loading: _loadingButton,
          onPressed: () => setState(() => _loadingButton = !_loadingButton),
        ),
        const SizedBox(height: ColiTripSpacing.s12),
        ColiTripPrimaryButton.brand(
          label: 'Moment de marque (exceptionnel)',
          onPressed: () {},
        ),
        const SizedBox(height: ColiTripSpacing.s12),
        ColiTripSecondaryButton(label: 'Action secondaire', onPressed: () {}),
        const SizedBox(height: ColiTripSpacing.s12),
        const ColiTripPrimaryButton(label: 'Désactivé', onPressed: null),
        const SizedBox(height: ColiTripSpacing.s12),
        Row(
          children: [
            ColiTripTertiaryButton(label: 'Tertiaire', onPressed: () {}),
            const Spacer(),
            ColiTripDangerButton(
              label: 'Supprimer',
              icon: Icons.delete_outline,
              expanded: false,
              onPressed: () {},
            ),
          ],
        ),
      ],
    );
  }

  // --- Champs ---
  Widget _fields() {
    return const Column(
      children: [
        ColiTripTextField(
          label: 'Nom complet',
          hint: 'Jean Dupont',
          helper: 'Tel qu’il figure sur votre pièce d’identité',
        ),
        SizedBox(height: ColiTripSpacing.s12),
        ColiTripTextField(
          label: 'Email',
          errorText: 'Adresse email invalide',
        ),
        SizedBox(height: ColiTripSpacing.s12),
        ColiTripTextField(
          label: 'Ville',
          successText: 'Trajet compatible',
        ),
        SizedBox(height: ColiTripSpacing.s12),
        ColiTripSearchField(hint: 'Rechercher un trajet…'),
        SizedBox(height: ColiTripSpacing.s12),
        ColiTripAmountField(label: 'Montant'),
        SizedBox(height: ColiTripSpacing.s12),
        ColiTripTextField(label: 'Champ désactivé', enabled: false),
      ],
    );
  }

  // --- Cartes ---
  Widget _cards() {
    return Column(
      children: [
        ColiTripObjectCard(
          onTap: () {},
          child: const Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Carte objet (trajet)', style: ColiTripTypography.cardTitle),
              SizedBox(height: ColiTripSpacing.s4),
              Text('Réservée aux objets métier tangibles.',
                  style: ColiTripTypography.bodySmall),
            ],
          ),
        ),
        const SizedBox(height: ColiTripSpacing.s12),
        const ColiTripStatusSurface(
          tone: ColiTripColors.brandPrimary,
          icon: Icons.info_outline,
          child: Text('Surface de statut à tonalité douce (jamais blanche).',
              style: ColiTripTypography.bodySmall),
        ),
        const SizedBox(height: ColiTripSpacing.s12),
        const ColiTripFinancialSurface(
          child: Text('Surface financière — filet ambre discret.',
              style: ColiTripTypography.bodyMedium),
        ),
        const SizedBox(height: ColiTripSpacing.s12),
        ColiTripObjectCard(
          padding: EdgeInsets.zero,
          child: ColiTripListItem(
            leading: const CircleAvatar(child: Text('JD')),
            title: 'Item de liste',
            subtitle: 'Sous-titre secondaire',
            trailing: const Icon(Icons.chevron_right),
            onTap: () {},
          ),
        ),
      ],
    );
  }

  // --- Badges ---
  Widget _badges() {
    return Wrap(
      spacing: ColiTripSpacing.s8,
      runSpacing: ColiTripSpacing.s8,
      crossAxisAlignment: WrapCrossAlignment.center,
      children: [
        const ColiTripStatusBadge(label: 'En attente', tone: ColiTripTone.warning),
        const ColiTripStatusBadge(label: 'Payé', tone: ColiTripTone.success),
        const ColiTripStatusBadge(label: 'En transit', tone: ColiTripTone.progress),
        const ColiTripStatusBadge(label: 'Litige', tone: ColiTripTone.danger),
        ColiTripFilterChip(
          label: 'Actifs',
          selected: _filterSelected,
          onSelected: (v) => setState(() => _filterSelected = v),
        ),
        const ColiTripUnreadDot(count: 3),
        const ColiTripUnreadDot(),
      ],
    );
  }

  // --- Bannières ---
  Widget _banners() {
    return Column(
      children: [
        ColiTripBanner.info('Votre trajet est visible dans la marketplace.'),
        const SizedBox(height: ColiTripSpacing.s8),
        ColiTripBanner.success('Paiement confirmé.', title: 'Réservation payée'),
        const SizedBox(height: ColiTripSpacing.s8),
        ColiTripBanner.warning('Vérification d’identité requise avant paiement.'),
        const SizedBox(height: ColiTripSpacing.s8),
        ColiTripBanner.error('Impossible de charger les trajets pour le moment.'),
      ],
    );
  }

  // --- États système ---
  Widget _states() {
    return Column(
      children: [
        SizedBox(
          height: 220,
          child: ColiTripEmptyState(
            icon: Icons.inbox_outlined,
            title: 'Aucune réservation',
            message: 'Vos réservations apparaîtront ici.',
            actionLabel: 'Explorer les trajets',
            onAction: () {},
          ),
        ),
        const SizedBox(height: ColiTripSpacing.s12),
        SizedBox(
          height: 220,
          child: ColiTripErrorState(
            title: 'Connexion perdue',
            message: 'Vérifiez votre réseau puis réessayez.',
            onRetry: () {},
          ),
        ),
        const SizedBox(height: ColiTripSpacing.s12),
        const SizedBox(height: 80, child: ColiTripLoader(label: 'Chargement…')),
        const SizedBox(height: ColiTripSpacing.s12),
        const Row(
          children: [
            Expanded(child: ColiTripSkeleton(height: 14)),
            SizedBox(width: ColiTripSpacing.s12),
            ColiTripSkeleton(width: 60, height: 14),
          ],
        ),
      ],
    );
  }

  // --- Route ---
  Widget _routes() {
    const pts = [
      ColiTripRoutePoint(
          label: 'Paris', sublabel: 'France', state: ColiTripNodeState.done),
      ColiTripRoutePoint(
          label: 'Cotonou',
          sublabel: 'Bénin',
          state: ColiTripNodeState.active),
    ];
    return const Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ColiTripRouteLine(points: pts),
        SizedBox(height: ColiTripSpacing.s24),
        ColiTripRouteLine(
          orientation: Axis.vertical,
          points: [
            ColiTripRoutePoint(
                label: 'Paris Charles-de-Gaulle',
                sublabel: '12 août',
                state: ColiTripNodeState.done),
            ColiTripRoutePoint(
                label: 'Cotonou Cadjèhoun',
                sublabel: '13 août',
                state: ColiTripNodeState.active),
          ],
        ),
      ],
    );
  }

  // --- Timeline ---
  Widget _timeline() {
    return const ColiTripTimeline(
      steps: [
        ColiTripTimelineStep(
            title: 'Réservation confirmée',
            subtitle: 'Aujourd’hui 09:14',
            state: ColiTripNodeState.done),
        ColiTripTimelineStep(
            title: 'Colis pris en charge',
            subtitle: 'En cours',
            state: ColiTripNodeState.active),
        ColiTripTimelineStep(title: 'Livraison', subtitle: 'À venir'),
      ],
    );
  }

  // --- Financial ---
  Widget _financial() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const ColiTripAmount(
              value: '128,40',
              variant: ColiTripAmountVariant.hero,
              emphasis: ColiTripAmountEmphasis.gain,
            ),
            const Spacer(),
            IconButton(
              onPressed: () => setState(() => _obscureAmount = !_obscureAmount),
              icon: Icon(_obscureAmount
                  ? Icons.visibility_off_outlined
                  : Icons.visibility_outlined),
            ),
          ],
        ),
        ColiTripAmount(value: '42,50', obscured: _obscureAmount),
        const SizedBox(height: ColiTripSpacing.s16),
        ColiTripOtpDisplay(code: _codeController.text.padRight(6, '0').substring(0, 6)),
        const SizedBox(height: ColiTripSpacing.s16),
        ColiTripCodeInput(controller: _codeController, onCompleted: (_) {}),
      ],
    );
  }

  // --- Navigation ---
  Widget _navigation() {
    return Column(
      children: [
        const ColiTripScreenHeader(
          title: 'En-tête avec retour',
          subtitle: 'Sans dégradé',
        ),
        const SizedBox(height: ColiTripSpacing.s12),
        ColiTripObjectCard(
          padding: EdgeInsets.zero,
          child: ColiTripBottomNav(
            currentIndex: 0,
            onSelect: (_) {},
            destinations: const [
              ColiTripNavDestination(
                  icon: Icons.home_outlined,
                  activeIcon: Icons.home,
                  label: 'Accueil'),
              ColiTripNavDestination(
                  icon: Icons.explore_outlined,
                  activeIcon: Icons.explore,
                  label: 'Explorer'),
              ColiTripNavDestination(
                  icon: Icons.receipt_long_outlined,
                  activeIcon: Icons.receipt_long,
                  label: 'Réservations',
                  badgeCount: 2),
              ColiTripNavDestination(
                  icon: Icons.person_outline,
                  activeIcon: Icons.person,
                  label: 'Compte'),
            ],
          ),
        ),
      ],
    );
  }
}
