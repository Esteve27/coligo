import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../foundations/colitrip_colors.dart';
import '../../foundations/colitrip_icon_sizes.dart';
import '../../foundations/colitrip_spacing.dart';
import '../../foundations/colitrip_typography.dart';

/// Champ de saisie « ligne claire » (PHASE 91-A3).
///
/// Fin wrapper au-dessus de [TextField] : le style vient du thème
/// (`InputDecorationTheme`), la logique reste à l'appelant. Aucun
/// [TextEditingController] n'est créé ni imposé ici.
class ColiTripTextField extends StatelessWidget {
  const ColiTripTextField({
    super.key,
    this.controller,
    this.label,
    this.hint,
    this.helper,
    this.errorText,
    this.successText,
    this.enabled = true,
    this.obscureText = false,
    this.keyboardType,
    this.textInputAction,
    this.prefixIcon,
    this.suffix,
    this.maxLines = 1,
    this.inputFormatters,
    this.onChanged,
    this.onSubmitted,
    this.autofillHints,
    this.semanticLabel,
  });

  final TextEditingController? controller;
  final String? label;
  final String? hint;
  final String? helper;
  final String? errorText;

  /// Message de validation positive (affiché uniquement si pas d'erreur).
  final String? successText;
  final bool enabled;
  final bool obscureText;
  final TextInputType? keyboardType;
  final TextInputAction? textInputAction;
  final IconData? prefixIcon;
  final Widget? suffix;
  final int maxLines;
  final List<TextInputFormatter>? inputFormatters;
  final ValueChanged<String>? onChanged;
  final ValueChanged<String>? onSubmitted;
  final List<String>? autofillHints;
  final String? semanticLabel;

  @override
  Widget build(BuildContext context) {
    final showSuccess = errorText == null && successText != null;
    final field = TextField(
      controller: controller,
      enabled: enabled,
      obscureText: obscureText,
      keyboardType: keyboardType,
      textInputAction: textInputAction,
      maxLines: obscureText ? 1 : maxLines,
      inputFormatters: inputFormatters,
      onChanged: onChanged,
      onSubmitted: onSubmitted,
      autofillHints: autofillHints,
      style: ColiTripTypography.bodyLarge,
      decoration: InputDecoration(
        labelText: label,
        hintText: hint,
        helperText: showSuccess ? successText : helper,
        helperStyle: showSuccess
            ? ColiTripTypography.caption.copyWith(color: ColiTripColors.success)
            : null,
        errorText: errorText,
        prefixIcon: prefixIcon == null
            ? null
            : Icon(prefixIcon, size: ColiTripIconSizes.inline),
        suffixIcon: suffix,
      ),
    );

    if (semanticLabel == null) return field;
    return Semantics(textField: true, label: semanticLabel, child: field);
  }
}

/// Champ de recherche (icône loupe + action de recherche).
class ColiTripSearchField extends StatelessWidget {
  const ColiTripSearchField({
    super.key,
    this.controller,
    this.hint,
    this.onChanged,
    this.onSubmitted,
  });

  final TextEditingController? controller;
  final String? hint;
  final ValueChanged<String>? onChanged;
  final ValueChanged<String>? onSubmitted;

  @override
  Widget build(BuildContext context) {
    return ColiTripTextField(
      controller: controller,
      hint: hint,
      prefixIcon: Icons.search,
      textInputAction: TextInputAction.search,
      onChanged: onChanged,
      onSubmitted: onSubmitted,
      semanticLabel: hint,
    );
  }
}

/// Champ montant (numérique décimal + suffixe devise en chiffres tabulaires).
class ColiTripAmountField extends StatelessWidget {
  const ColiTripAmountField({
    super.key,
    this.controller,
    this.label,
    this.currency = '€',
    this.errorText,
    this.onChanged,
  });

  final TextEditingController? controller;
  final String? label;
  final String currency;
  final String? errorText;
  final ValueChanged<String>? onChanged;

  @override
  Widget build(BuildContext context) {
    return ColiTripTextField(
      controller: controller,
      label: label,
      errorText: errorText,
      keyboardType: const TextInputType.numberWithOptions(decimal: true),
      inputFormatters: [
        FilteringTextInputFormatter.allow(RegExp(r'[0-9.,]')),
      ],
      onChanged: onChanged,
      suffix: Padding(
        padding: const EdgeInsets.only(right: ColiTripSpacing.s16),
        child: Text(
          currency,
          style: ColiTripTypography.financialInline
              .copyWith(color: ColiTripColors.inkSecondary),
        ),
      ),
    );
  }
}

/// Saisie d'un code (OTP / remise / livraison) à [length] cases.
///
/// Le masquage éventuel est contrôlé par [obscure] (paramètre du composant),
/// jamais par une règle métier interne.
class ColiTripCodeInput extends StatelessWidget {
  const ColiTripCodeInput({
    super.key,
    required this.controller,
    this.length = 6,
    this.obscure = false,
    this.onCompleted,
    this.autofocus = false,
  });

  final TextEditingController controller;
  final int length;
  final bool obscure;
  final ValueChanged<String>? onCompleted;
  final bool autofocus;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      textField: true,
      label: 'Code à $length chiffres',
      child: TextField(
        controller: controller,
        autofocus: autofocus,
        keyboardType: TextInputType.number,
        textAlign: TextAlign.center,
        maxLength: length,
        obscureText: obscure,
        style: ColiTripTypography.otp,
        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
        onChanged: (v) {
          if (v.length == length) onCompleted?.call(v);
        },
        decoration: const InputDecoration(counterText: ''),
      ),
    );
  }
}
