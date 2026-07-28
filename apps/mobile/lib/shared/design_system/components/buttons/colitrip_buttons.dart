import 'package:flutter/material.dart';

import '../../foundations/colitrip_colors.dart';
import '../../foundations/colitrip_control_sizes.dart';
import '../../foundations/colitrip_icon_sizes.dart';
import '../../foundations/colitrip_radius.dart';
import '../../foundations/colitrip_spacing.dart';

/// Hiérarchie d'action « ligne claire » (PHASE 91-A3).
///
/// Le bouton primaire est un **aplat bleu** (aucun dégradé imposé). Une seule
/// variante de marque exceptionnelle existe ([ColiTripPrimaryButton.brand]) et
/// n'est à réserver qu'à un unique moment fort par écran.
enum _ButtonKind { primary, brand, secondary, tertiary, danger }

class _ColiTripButton extends StatelessWidget {
  const _ColiTripButton({
    required this.label,
    required this.onPressed,
    required this.kind,
    this.icon,
    this.loading = false,
    this.expanded = true,
  });

  final String label;
  final VoidCallback? onPressed;
  final _ButtonKind kind;
  final IconData? icon;
  final bool loading;
  final bool expanded;

  bool get _enabled => onPressed != null && !loading;

  @override
  Widget build(BuildContext context) {
    final child = _buildChild(context);
    final button = switch (kind) {
      _ButtonKind.primary => FilledButton(
          onPressed: _enabled ? onPressed : null,
          child: child,
        ),
      _ButtonKind.brand => _BrandButton(
          onPressed: _enabled ? onPressed : null,
          child: child,
        ),
      _ButtonKind.danger => FilledButton(
          onPressed: _enabled ? onPressed : null,
          style: FilledButton.styleFrom(
            backgroundColor: ColiTripColors.error,
            foregroundColor: ColiTripColors.inkInverse,
            disabledBackgroundColor: ColiTripColors.borderSubtle,
            disabledForegroundColor: ColiTripColors.inkTertiary,
            minimumSize: const Size(0, ColiTripControlSizes.buttonHeight),
            shape: const RoundedRectangleBorder(borderRadius: ColiTripRadius.pillAll),
          ),
          child: child,
        ),
      _ButtonKind.secondary => OutlinedButton(
          onPressed: _enabled ? onPressed : null,
          child: child,
        ),
      _ButtonKind.tertiary => TextButton(
          onPressed: _enabled ? onPressed : null,
          child: child,
        ),
    };

    return SizedBox(width: expanded ? double.infinity : null, child: button);
  }

  Widget _buildChild(BuildContext context) {
    if (loading) {
      final onColor = switch (kind) {
        _ButtonKind.secondary || _ButtonKind.tertiary => ColiTripColors.brandPrimary,
        _ => ColiTripColors.inkInverse,
      };
      return SizedBox(
        height: ColiTripIconSizes.action,
        width: ColiTripIconSizes.action,
        child: CircularProgressIndicator(strokeWidth: 2.4, color: onColor),
      );
    }
    if (icon == null) return Text(label, overflow: TextOverflow.ellipsis);
    return Row(
      mainAxisSize: MainAxisSize.min,
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Icon(icon, size: ColiTripIconSizes.action),
        const SizedBox(width: ColiTripSpacing.iconTextGap),
        Flexible(child: Text(label, overflow: TextOverflow.ellipsis)),
      ],
    );
  }
}

/// Bouton primaire — aplat bleu premium (action principale d'un écran).
class ColiTripPrimaryButton extends StatelessWidget {
  const ColiTripPrimaryButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.loading = false,
    this.expanded = true,
  }) : _kind = _ButtonKind.primary;

  /// Variante de marque **exceptionnelle** (dégradé bleu→cyan). À n'utiliser
  /// que pour un unique moment fort ; jamais comme bouton primaire par défaut.
  const ColiTripPrimaryButton.brand({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.loading = false,
    this.expanded = true,
  }) : _kind = _ButtonKind.brand;

  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final bool loading;
  final bool expanded;
  final _ButtonKind _kind;

  @override
  Widget build(BuildContext context) => _ColiTripButton(
        label: label,
        onPressed: onPressed,
        kind: _kind,
        icon: icon,
        loading: loading,
        expanded: expanded,
      );
}

/// Bouton secondaire — contour, surface blanche.
class ColiTripSecondaryButton extends StatelessWidget {
  const ColiTripSecondaryButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.loading = false,
    this.expanded = true,
  });

  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final bool loading;
  final bool expanded;

  @override
  Widget build(BuildContext context) => _ColiTripButton(
        label: label,
        onPressed: onPressed,
        kind: _ButtonKind.secondary,
        icon: icon,
        loading: loading,
        expanded: expanded,
      );
}

/// Bouton tertiaire — texte seul, action de faible poids.
class ColiTripTertiaryButton extends StatelessWidget {
  const ColiTripTertiaryButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.expanded = false,
  });

  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final bool expanded;

  @override
  Widget build(BuildContext context) => _ColiTripButton(
        label: label,
        onPressed: onPressed,
        kind: _ButtonKind.tertiary,
        icon: icon,
        expanded: expanded,
      );
}

/// Bouton d'action destructive — rouge, réservé aux suppressions réelles.
class ColiTripDangerButton extends StatelessWidget {
  const ColiTripDangerButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.loading = false,
    this.expanded = true,
  });

  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final bool loading;
  final bool expanded;

  @override
  Widget build(BuildContext context) => _ColiTripButton(
        label: label,
        onPressed: onPressed,
        kind: _ButtonKind.danger,
        icon: icon,
        loading: loading,
        expanded: expanded,
      );
}

/// Bouton icône seul (en-tête, action compacte). Requiert un [semanticLabel].
class ColiTripIconButton extends StatelessWidget {
  const ColiTripIconButton({
    super.key,
    required this.icon,
    required this.onPressed,
    required this.semanticLabel,
    this.foreground = ColiTripColors.inkPrimary,
    this.background,
  });

  final IconData icon;
  final VoidCallback? onPressed;
  final String semanticLabel;
  final Color foreground;
  final Color? background;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: semanticLabel,
      child: SizedBox(
        width: ColiTripControlSizes.touchMin,
        height: ColiTripControlSizes.touchMin,
        child: Material(
          color: background ?? Colors.transparent,
          shape: const CircleBorder(),
          clipBehavior: Clip.antiAlias,
          child: IconButton(
            onPressed: onPressed,
            icon: Icon(icon, size: ColiTripIconSizes.action),
            color: foreground,
            tooltip: semanticLabel,
          ),
        ),
      ),
    );
  }
}

/// Fond dégradé bleu→cyan de la variante de marque (usage exceptionnel).
class _BrandButton extends StatelessWidget {
  const _BrandButton({required this.onPressed, required this.child});

  final VoidCallback? onPressed;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final enabled = onPressed != null;
    return Opacity(
      opacity: enabled ? 1 : 0.5,
      child: DecoratedBox(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            colors: [ColiTripColors.brandPrimary, ColiTripColors.progressCyan],
            begin: Alignment.centerLeft,
            end: Alignment.centerRight,
          ),
          borderRadius: ColiTripRadius.pillAll,
        ),
        child: FilledButton(
          onPressed: onPressed,
          style: FilledButton.styleFrom(
            backgroundColor: Colors.transparent,
            foregroundColor: ColiTripColors.inkInverse,
            disabledBackgroundColor: Colors.transparent,
            disabledForegroundColor: ColiTripColors.inkInverse,
            shadowColor: Colors.transparent,
            elevation: 0,
            minimumSize: const Size(0, ColiTripControlSizes.buttonHeight),
            shape: const RoundedRectangleBorder(borderRadius: ColiTripRadius.pillAll),
          ),
          child: child,
        ),
      ),
    );
  }
}
