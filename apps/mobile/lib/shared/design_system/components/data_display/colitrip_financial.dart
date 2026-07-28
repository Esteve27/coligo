import 'package:flutter/material.dart';

import '../../foundations/colitrip_colors.dart';
import '../../foundations/colitrip_spacing.dart';
import '../../foundations/colitrip_typography.dart';

/// Mise en avant d'un montant (PHASE 91-A3).
///
/// Composant d'**affichage** : recoit une valeur deja formatee. L'ambre
/// ([ColiTripAmountEmphasis.gain]) reste reserve aux gains -- jamais applique
/// automatiquement a tous les montants.
enum ColiTripAmountVariant { hero, inline }

enum ColiTripAmountEmphasis { neutral, gain }

class ColiTripAmount extends StatelessWidget {
  const ColiTripAmount({
    super.key,
    required this.value,
    this.currency = '€',
    this.variant = ColiTripAmountVariant.inline,
    this.emphasis = ColiTripAmountEmphasis.neutral,
    this.obscured = false,
    this.semanticLabel,
  });

  /// Montant deja formate (ex. « 42,50 »).
  final String value;
  final String currency;
  final ColiTripAmountVariant variant;
  final ColiTripAmountEmphasis emphasis;

  /// Masque la valeur (pilote par le composant, pas par une regle metier).
  final bool obscured;
  final String? semanticLabel;

  @override
  Widget build(BuildContext context) {
    final base = variant == ColiTripAmountVariant.hero
        ? ColiTripTypography.financialHero
        : ColiTripTypography.financialInline;
    final color = emphasis == ColiTripAmountEmphasis.gain
        ? ColiTripColors.warning
        : ColiTripColors.inkPrimary;
    final formatted = '$value $currency';
    final display = obscured ? '••••' : formatted;

    return Semantics(
      label: semanticLabel ??
          (obscured ? 'Montant masque' : formatted),
      child: Text(
        display,
        style: base.copyWith(color: color),
      ),
    );
  }
}

/// Affichage d'un code (OTP / remise / livraison) en cases lisibles.
class ColiTripOtpDisplay extends StatelessWidget {
  const ColiTripOtpDisplay({
    super.key,
    required this.code,
    this.obscured = false,
  });

  final String code;

  /// Masque le code (controle par parametre du composant).
  final bool obscured;

  @override
  Widget build(BuildContext context) {
    final chars = code.split('');
    return Semantics(
      label: obscured ? 'Code masque' : 'Code $code',
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          for (final c in chars)
            Container(
              margin: const EdgeInsets.symmetric(horizontal: ColiTripSpacing.s4),
              width: 40,
              height: 52,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: ColiTripColors.surfaceSecondary,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Text(obscured ? '•' : c, style: ColiTripTypography.otp),
            ),
        ],
      ),
    );
  }
}
