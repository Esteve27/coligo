import 'package:flutter/material.dart';

import '../../foundations/colitrip_borders.dart';
import '../../foundations/colitrip_colors.dart';
import '../../foundations/colitrip_control_sizes.dart';
import '../../foundations/colitrip_icon_sizes.dart';
import '../../foundations/colitrip_spacing.dart';
import '../../foundations/colitrip_typography.dart';
import '../data_display/colitrip_badges.dart';

/// Définition d'un onglet de navigation.
class ColiTripNavDestination {
  const ColiTripNavDestination({
    required this.icon,
    required this.activeIcon,
    required this.label,
    this.badgeCount,
  });

  final IconData icon;
  final IconData activeIcon;
  final String label;
  final int? badgeCount;
}

/// Barre de navigation basse **intégrée et légère** (PHASE 91-A3).
///
/// Décisions : pas de barre flottante imposée, pas de grande capsule bleue
/// autour de l'onglet actif — l'actif est signalé par la couleur, l'icône
/// pleine et un court repère. Labels toujours visibles, cibles ≥ 48 dp.
class ColiTripBottomNav extends StatelessWidget {
  const ColiTripBottomNav({
    super.key,
    required this.destinations,
    required this.currentIndex,
    required this.onSelect,
  });

  final List<ColiTripNavDestination> destinations;
  final int currentIndex;
  final ValueChanged<int> onSelect;

  @override
  Widget build(BuildContext context) {
    // `Material` interne : le composant est autonome (les `InkResponse` des
    // items ont toujours un ancêtre Material, y compris employé directement
    // comme `bottomNavigationBar` d'un Scaffold).
    return Material(
      type: MaterialType.transparency,
      child: DecoratedBox(
        decoration: const BoxDecoration(
          color: ColiTripColors.surfacePrimary,
          border: Border(top: ColiTripBorders.subtle),
        ),
        child: SafeArea(
          top: false,
          child: SizedBox(
            height: ColiTripControlSizes.navBarHeight,
            child: Row(
              // Les items s'étirent sur toute la hauteur de la barre (64 dp,
              // ≥ cible tactile 48 dp) : la zone tactile couvre toute la bande
              // et le contenu reste centré sans risque de débordement.
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                for (var i = 0; i < destinations.length; i++)
                  Expanded(
                    child: _NavItem(
                      destination: destinations[i],
                      selected: i == currentIndex,
                      onTap: () => onSelect(i),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _NavItem extends StatelessWidget {
  const _NavItem({
    required this.destination,
    required this.selected,
    required this.onTap,
  });

  final ColiTripNavDestination destination;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final color =
        selected ? ColiTripColors.brandPrimary : ColiTripColors.inkTertiary;
    final hasBadge = destination.badgeCount != null && destination.badgeCount! > 0;

    return Semantics(
      button: true,
      selected: selected,
      label: destination.label,
      child: InkResponse(
        onTap: onTap,
        radius: 40,
        // La `Row` parente étire l'item sur la hauteur de la barre (64 dp) ;
        // la `Column` centre son contenu. Pas de hauteur fixe ici : le contenu
        // (repère + icône + libellé) se centre sans risque de débordement.
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              height: 3,
              width: 20,
              margin: const EdgeInsets.only(bottom: 4),
              decoration: BoxDecoration(
                color: selected
                    ? ColiTripColors.brandPrimary
                    : Colors.transparent,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
            Stack(
              clipBehavior: Clip.none,
              children: [
                Icon(
                  selected ? destination.activeIcon : destination.icon,
                  size: ColiTripIconSizes.nav,
                  color: color,
                ),
                if (hasBadge)
                  Positioned(
                    right: -8,
                    top: -6,
                    child: ColiTripUnreadDot(count: destination.badgeCount),
                  ),
              ],
            ),
            const SizedBox(height: 2),
            Text(
              destination.label,
              style: ColiTripTypography.caption.copyWith(
                color: color,
                fontWeight: FontWeight.w600,
              ),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ],
        ),
      ),
    );
  }
}

/// En-tête d'écran unifié (PHASE 91-A3) — **sans dégradé**.
///
/// Titre aligné à gauche, retour optionnel, actions secondaires optionnelles.
class ColiTripScreenHeader extends StatelessWidget {
  const ColiTripScreenHeader({
    super.key,
    required this.title,
    this.subtitle,
    this.onBack,
    this.actions = const [],
  });

  final String title;
  final String? subtitle;
  final VoidCallback? onBack;
  final List<Widget> actions;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(
        horizontal: ColiTripSpacing.screenHMargin,
        vertical: ColiTripSpacing.s12,
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          if (onBack != null)
            Padding(
              padding: const EdgeInsets.only(right: ColiTripSpacing.s8),
              child: SizedBox(
                width: ColiTripControlSizes.touchMin,
                height: ColiTripControlSizes.touchMin,
                child: IconButton(
                  onPressed: onBack,
                  tooltip: 'Retour',
                  icon: const Icon(Icons.arrow_back),
                  color: ColiTripColors.inkPrimary,
                ),
              ),
            ),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(title, style: ColiTripTypography.screenTitle),
                if (subtitle != null)
                  Text(subtitle!, style: ColiTripTypography.bodySmall),
              ],
            ),
          ),
          ...actions,
        ],
      ),
    );
  }
}
