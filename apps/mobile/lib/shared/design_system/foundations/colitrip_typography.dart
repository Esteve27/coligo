import 'package:flutter/material.dart';
import 'colitrip_colors.dart';

/// Échelle typographique « ligne claire » (PHASE 91-A3).
///
/// POLICE — état réel : **Inter n'est pas embarquée** dans le dépôt (aucun
/// `.ttf` présent). [fontFamily] vaut donc `null` : on utilise le fallback
/// système (SF Pro sur iOS, Roboto sur Android), tous deux nets et premium.
///
/// Pour embarquer Inter plus tard (voir README du design system) :
///  1. déposer `Inter-Regular/Medium/SemiBold/Bold.ttf` dans `assets/fonts/`
///     (licence SIL Open Font License 1.1) ;
///  2. déclarer la famille `Inter` dans `pubspec.yaml` ;
///  3. passer [fontFamily] à `'Inter'`.
///
/// On ne prétend pas embarquer une police absente. Les chiffres tabulaires
/// s'appliquent via `FontFeature.tabularFigures()`, supporté aussi bien par
/// SF Pro / Roboto que par Inter.
class ColiTripTypography {
  ColiTripTypography._();

  /// `null` = police système. Passer à `'Inter'` une fois les TTF embarqués.
  static const String? fontFamily = null;

  static const List<FontFeature> _tabular = [FontFeature.tabularFigures()];

  static const TextStyle display = TextStyle(
    fontFamily: fontFamily,
    fontSize: 32,
    height: 1.12,
    fontWeight: FontWeight.w800,
    letterSpacing: -0.4,
    color: ColiTripColors.inkPrimary,
  );

  static const TextStyle screenTitle = TextStyle(
    fontFamily: fontFamily,
    fontSize: 26,
    height: 1.15,
    fontWeight: FontWeight.w700,
    letterSpacing: -0.2,
    color: ColiTripColors.inkPrimary,
  );

  static const TextStyle sectionTitle = TextStyle(
    fontFamily: fontFamily,
    fontSize: 19,
    height: 1.2,
    fontWeight: FontWeight.w600,
    color: ColiTripColors.inkPrimary,
  );

  static const TextStyle cardTitle = TextStyle(
    fontFamily: fontFamily,
    fontSize: 16,
    height: 1.25,
    fontWeight: FontWeight.w600,
    color: ColiTripColors.inkPrimary,
  );

  static const TextStyle bodyLarge = TextStyle(
    fontFamily: fontFamily,
    fontSize: 15,
    height: 1.5,
    fontWeight: FontWeight.w400,
    color: ColiTripColors.inkPrimary,
  );

  static const TextStyle bodyMedium = TextStyle(
    fontFamily: fontFamily,
    fontSize: 14,
    height: 1.45,
    fontWeight: FontWeight.w400,
    color: ColiTripColors.inkSecondary,
  );

  static const TextStyle bodySmall = TextStyle(
    fontFamily: fontFamily,
    fontSize: 13,
    height: 1.4,
    fontWeight: FontWeight.w400,
    color: ColiTripColors.inkSecondary,
  );

  static const TextStyle labelLarge = TextStyle(
    fontFamily: fontFamily,
    fontSize: 14,
    height: 1.2,
    fontWeight: FontWeight.w600,
    color: ColiTripColors.inkPrimary,
  );

  static const TextStyle labelMedium = TextStyle(
    fontFamily: fontFamily,
    fontSize: 13,
    height: 1.2,
    fontWeight: FontWeight.w600,
    color: ColiTripColors.inkPrimary,
  );

  static const TextStyle caption = TextStyle(
    fontFamily: fontFamily,
    fontSize: 12,
    height: 1.3,
    fontWeight: FontWeight.w500,
    color: ColiTripColors.inkTertiary,
  );

  /// Montant en vedette (solde, gain). Chiffres tabulaires.
  static const TextStyle financialHero = TextStyle(
    fontFamily: fontFamily,
    fontSize: 30,
    height: 1.1,
    fontWeight: FontWeight.w700,
    letterSpacing: -0.4,
    fontFeatures: _tabular,
    color: ColiTripColors.inkPrimary,
  );

  /// Montant inline (dans une ligne, un item). Chiffres tabulaires.
  static const TextStyle financialInline = TextStyle(
    fontFamily: fontFamily,
    fontSize: 16,
    height: 1.2,
    fontWeight: FontWeight.w600,
    fontFeatures: _tabular,
    color: ColiTripColors.inkPrimary,
  );

  /// Code OTP / remise / livraison. Chiffres tabulaires, chasse ouverte.
  static const TextStyle otp = TextStyle(
    fontFamily: fontFamily,
    fontSize: 24,
    height: 1.1,
    fontWeight: FontWeight.w700,
    letterSpacing: 6,
    fontFeatures: _tabular,
    color: ColiTripColors.inkPrimary,
  );

  /// Libellé de statut (court, capitales justifiées uniquement ici).
  static const TextStyle status = TextStyle(
    fontFamily: fontFamily,
    fontSize: 11,
    height: 1.1,
    fontWeight: FontWeight.w700,
    letterSpacing: 0.5,
  );

  /// Construit le [TextTheme] Material 3 à partir de l'échelle ColiTrip.
  static TextTheme textTheme() {
    return const TextTheme(
      displayLarge: display,
      displayMedium: display,
      headlineLarge: screenTitle,
      headlineMedium: screenTitle,
      headlineSmall: sectionTitle,
      titleLarge: sectionTitle,
      titleMedium: cardTitle,
      titleSmall: labelLarge,
      bodyLarge: bodyLarge,
      bodyMedium: bodyMedium,
      bodySmall: bodySmall,
      labelLarge: labelLarge,
      labelMedium: labelMedium,
      labelSmall: caption,
    );
  }
}
