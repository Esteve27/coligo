import 'package:flutter/material.dart';

import '../../foundations/colitrip_borders.dart';
import '../../foundations/colitrip_colors.dart';
import '../../foundations/colitrip_control_sizes.dart';
import '../../foundations/colitrip_elevation.dart';
import '../../foundations/colitrip_radius.dart';
import '../../foundations/colitrip_spacing.dart';
import '../../foundations/colitrip_typography.dart';

/// Carte d'objet métier tangible (trajet, colis, réservation) — PHASE 91-A3.
///
/// La carte est **réservée aux objets manipulables**. Une simple section de
/// contenu ne doit pas devenir une carte blanche (utiliser [ColiTripSection]).
class ColiTripObjectCard extends StatelessWidget {
  const ColiTripObjectCard({
    super.key,
    required this.child,
    this.onTap,
    this.padding = const EdgeInsets.all(ColiTripSpacing.cardPadding),
    this.elevated = false,
    this.semanticLabel,
  });

  final Widget child;
  final VoidCallback? onTap;
  final EdgeInsets padding;

  /// Ombre de repos très légère (objet détaché). Par défaut : trait seul.
  final bool elevated;
  final String? semanticLabel;

  @override
  Widget build(BuildContext context) {
    final content = DecoratedBox(
      decoration: BoxDecoration(
        color: ColiTripColors.surfacePrimary,
        borderRadius: ColiTripRadius.cardAll,
        border: ColiTripBorders.allSubtle,
        boxShadow: elevated ? ColiTripElevation.rest : ColiTripElevation.none,
      ),
      child: Material(
        type: MaterialType.transparency,
        child: InkWell(
          onTap: onTap,
          borderRadius: ColiTripRadius.cardAll,
          child: Padding(padding: padding, child: child),
        ),
      ),
    );
    if (semanticLabel == null) return content;
    return Semantics(
      container: true,
      button: onTap != null,
      label: semanticLabel,
      child: content,
    );
  }
}

/// Surface de statut/contexte à tonalité douce (jamais blanche).
///
/// [tone] fournit couleur forte (texte/icône) + fond doux dérivé.
class ColiTripStatusSurface extends StatelessWidget {
  const ColiTripStatusSurface({
    super.key,
    required this.child,
    required this.tone,
    this.softBackground,
    this.icon,
    this.padding = const EdgeInsets.all(ColiTripSpacing.s16),
  });

  final Widget child;
  final Color tone;
  final Color? softBackground;
  final IconData? icon;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: softBackground ?? tone.withValues(alpha: 0.1),
        borderRadius: ColiTripRadius.lgAll,
      ),
      child: Padding(
        padding: padding,
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (icon != null) ...[
              Icon(icon, size: 20, color: tone),
              const SizedBox(width: ColiTripSpacing.s12),
            ],
            Expanded(child: child),
          ],
        ),
      ),
    );
  }
}

/// Surface financière : montant mis en valeur avec un filet ambre discret.
class ColiTripFinancialSurface extends StatelessWidget {
  const ColiTripFinancialSurface({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(ColiTripSpacing.s20),
  });

  final Widget child;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) {
    // Filet ambre à gauche + coins arrondis : un `Border` non uniforme ne peut
    // pas porter de `borderRadius` (Flutter lève à la peinture). On rend donc
    // l'accent comme une **barre gauche** dans un `ClipRRect`, avec une bordure
    // uniforme discrète autour.
    return DecoratedBox(
      decoration: const BoxDecoration(
        color: ColiTripColors.surfacePrimary,
        borderRadius: ColiTripRadius.cardAll,
        border: Border.fromBorderSide(ColiTripBorders.subtle),
      ),
      child: ClipRRect(
        borderRadius: ColiTripRadius.cardAll,
        child: IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const SizedBox(
                width: 3,
                child: ColoredBox(color: ColiTripColors.accentAmber),
              ),
              Expanded(child: Padding(padding: padding, child: child)),
            ],
          ),
        ),
      ),
    );
  }
}

/// Section d'écran : titre + contenu séparés par l'espace. **Pas une carte.**
class ColiTripSection extends StatelessWidget {
  const ColiTripSection({
    super.key,
    required this.child,
    this.title,
    this.action,
  });

  final Widget child;
  final String? title;

  /// Action secondaire alignée à droite du titre (ex. « Voir tout »).
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (title != null) ...[
          Row(
            children: [
              Expanded(
                child: Text(title!, style: ColiTripTypography.sectionTitle),
              ),
              if (action != null) action!,
            ],
          ),
          const SizedBox(height: ColiTripSpacing.s12),
        ],
        child,
      ],
    );
  }
}

/// Item de liste générique (icône/avatar, titre, sous-titre, trailing).
class ColiTripListItem extends StatelessWidget {
  const ColiTripListItem({
    super.key,
    required this.title,
    this.subtitle,
    this.leading,
    this.trailing,
    this.onTap,
  });

  final String title;
  final String? subtitle;
  final Widget? leading;
  final Widget? trailing;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      type: MaterialType.transparency,
      child: InkWell(
        onTap: onTap,
        borderRadius: ColiTripRadius.mdAll,
        child: ConstrainedBox(
          constraints: const BoxConstraints(
            minHeight: ColiTripControlSizes.listItemMinHeight,
          ),
          child: Padding(
            padding: const EdgeInsets.symmetric(
              horizontal: ColiTripSpacing.s12,
              vertical: ColiTripSpacing.s12,
            ),
            child: Row(
              children: [
                if (leading != null) ...[
                  leading!,
                  const SizedBox(width: ColiTripSpacing.s12),
                ],
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(title, style: ColiTripTypography.cardTitle),
                      if (subtitle != null)
                        Text(subtitle!, style: ColiTripTypography.bodySmall),
                    ],
                  ),
                ),
                if (trailing != null) ...[
                  const SizedBox(width: ColiTripSpacing.s12),
                  trailing!,
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}
