import 'package:flutter/material.dart';

import '../../foundations/colitrip_colors.dart';
import '../../foundations/colitrip_radius.dart';
import '../../foundations/colitrip_spacing.dart';
import '../../foundations/colitrip_tone.dart';
import '../../foundations/colitrip_typography.dart';

/// Badge de statut (PHASE 91-A3). Libellé court, tonalité sémantique.
/// Le libellé n'est jamais recolorisé automatiquement : la couleur double
/// l'information textuelle (accessibilité — jamais la couleur seule).
class ColiTripStatusBadge extends StatelessWidget {
  const ColiTripStatusBadge({
    super.key,
    required this.label,
    this.tone = ColiTripTone.neutral,
  });

  final String label;
  final ColiTripTone tone;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: tone.soft,
        borderRadius: ColiTripRadius.pillAll,
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: ColiTripSpacing.s8,
          vertical: ColiTripSpacing.s4,
        ),
        child: Text(
          label.toUpperCase(),
          style: ColiTripTypography.status.copyWith(color: tone.strong),
        ),
      ),
    );
  }
}

/// Chip de filtre sélectionnable (cible tactile ≥ 40 dp).
class ColiTripFilterChip extends StatelessWidget {
  const ColiTripFilterChip({
    super.key,
    required this.label,
    required this.selected,
    required this.onSelected,
    this.icon,
  });

  final String label;
  final bool selected;
  final ValueChanged<bool> onSelected;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    return FilterChip(
      label: Text(label),
      selected: selected,
      onSelected: onSelected,
      avatar: icon == null ? null : Icon(icon, size: 16),
      showCheckmark: false,
      backgroundColor: ColiTripColors.surfaceSecondary,
      selectedColor: ColiTripColors.brandPrimarySoft,
      side: BorderSide.none,
      labelStyle: ColiTripTypography.labelMedium.copyWith(
        color: selected ? ColiTripColors.brandPrimary : ColiTripColors.inkSecondary,
      ),
      shape: const RoundedRectangleBorder(borderRadius: ColiTripRadius.pillAll),
    );
  }
}

/// Pastille « non lu » — point coloré, optionnellement avec compteur.
class ColiTripUnreadDot extends StatelessWidget {
  const ColiTripUnreadDot({super.key, this.count, this.semanticLabel});

  final int? count;
  final String? semanticLabel;

  @override
  Widget build(BuildContext context) {
    final hasCount = count != null && count! > 0;
    final label = semanticLabel ??
        (hasCount ? '$count élément(s) non lu(s)' : 'Non lu');
    return Semantics(
      label: label,
      child: Container(
        constraints: const BoxConstraints(minWidth: 18, minHeight: 18),
        padding: EdgeInsets.symmetric(horizontal: hasCount ? 5 : 0),
        decoration: const BoxDecoration(
          color: ColiTripColors.error,
          shape: BoxShape.circle,
        ),
        alignment: Alignment.center,
        child: hasCount
            ? Text(
                count! > 99 ? '99+' : '$count',
                style: ColiTripTypography.status.copyWith(
                  color: ColiTripColors.inkInverse,
                ),
              )
            : const SizedBox(width: 8, height: 8),
      ),
    );
  }
}
