import 'package:flutter/material.dart';

import '../../app/theme.dart';

/// Bouton principal **dégradé bleu → cyan** (CTA premium ColiGo), avec état de
/// chargement intégré (spinner + libellé) et icône optionnelle.
class ColigoPrimaryButton extends StatelessWidget {
  const ColigoPrimaryButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.loading = false,
    this.loadingLabel,
    this.icon,
    this.height = 54,
  });

  final String label;
  final VoidCallback? onPressed;
  final bool loading;
  final String? loadingLabel;
  final IconData? icon;
  final double height;

  @override
  Widget build(BuildContext context) {
    final disabled = onPressed == null || loading;
    return Opacity(
      opacity: disabled ? 0.6 : 1,
      child: DecoratedBox(
        decoration: BoxDecoration(
          gradient: ColiGoTheme.headerGradient,
          borderRadius: BorderRadius.circular(ColiGoTheme.radiusPill),
          boxShadow: disabled ? null : ColiGoTheme.brandShadow,
        ),
        child: Material(
          color: Colors.transparent,
          child: InkWell(
            onTap: disabled ? null : onPressed,
            borderRadius: BorderRadius.circular(ColiGoTheme.radiusPill),
            child: SizedBox(
              height: height,
              child: Center(
                child: loading
                    ? Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(
                              strokeWidth: 2.2,
                              valueColor:
                                  AlwaysStoppedAnimation<Color>(Colors.white),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Text(loadingLabel ?? label, style: _labelStyle),
                        ],
                      )
                    : Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          if (icon != null) ...[
                            Icon(icon, color: Colors.white, size: 19),
                            const SizedBox(width: 9),
                          ],
                          Text(label, style: _labelStyle),
                        ],
                      ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  static const _labelStyle = TextStyle(
    color: Colors.white,
    fontWeight: FontWeight.w800,
    fontSize: 15,
  );
}

/// Bouton secondaire blanc bordé (actions non primaires).
class ColigoSecondaryButton extends StatelessWidget {
  const ColigoSecondaryButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.danger = false,
  });

  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final bool danger;

  @override
  Widget build(BuildContext context) {
    final color = danger ? ColiGoTheme.danger : ColiGoTheme.primary;
    return OutlinedButton.icon(
      onPressed: onPressed,
      style: OutlinedButton.styleFrom(
        foregroundColor: color,
        side: BorderSide(
            color: danger
                ? ColiGoTheme.danger.withValues(alpha: 0.4)
                : ColiGoTheme.border),
      ),
      icon: icon == null
          ? const SizedBox.shrink()
          : Icon(icon, size: 18, color: color),
      label: Text(label),
    );
  }
}
