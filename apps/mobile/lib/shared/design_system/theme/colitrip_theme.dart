import 'package:flutter/material.dart';

import '../foundations/colitrip_borders.dart';
import '../foundations/colitrip_colors.dart';
import '../foundations/colitrip_control_sizes.dart';
import '../foundations/colitrip_radius.dart';
import '../foundations/colitrip_spacing.dart';
import '../foundations/colitrip_typography.dart';

/// Thème Flutter centralisé « Ligne claire » (PHASE 91-A3).
///
/// Cible visuelle du nouveau design system ColiTrip. Il n'est PAS encore
/// appliqué globalement à l'app (migration écran-par-écran en 91-B+) ; la
/// galerie interne l'applique localement pour validation.
///
/// Le [ColorScheme] est dérivé d'un seed puis **explicitement corrigé** rôle
/// par rôle (on ne se repose pas sur `fromSeed` seul). Pas de mode sombre.
class ColiTripTheme {
  ColiTripTheme._();

  static ColorScheme get lightScheme {
    return ColorScheme.fromSeed(
      seedColor: ColiTripColors.brandPrimary,
      brightness: Brightness.light,
    ).copyWith(
      primary: ColiTripColors.brandPrimary,
      onPrimary: ColiTripColors.inkInverse,
      primaryContainer: ColiTripColors.brandPrimarySoft,
      onPrimaryContainer: ColiTripColors.brandPrimaryPressed,
      secondary: ColiTripColors.progressCyan,
      onSecondary: ColiTripColors.inkInverse,
      secondaryContainer: ColiTripColors.progressCyanSoft,
      onSecondaryContainer: ColiTripColors.inkPrimary,
      tertiary: ColiTripColors.accentAmber,
      onTertiary: ColiTripColors.inkPrimary,
      tertiaryContainer: ColiTripColors.accentAmberSoft,
      onTertiaryContainer: ColiTripColors.warning,
      error: ColiTripColors.error,
      onError: ColiTripColors.inkInverse,
      errorContainer: ColiTripColors.errorSoft,
      onErrorContainer: ColiTripColors.error,
      surface: ColiTripColors.surfacePrimary,
      onSurface: ColiTripColors.inkPrimary,
      onSurfaceVariant: ColiTripColors.inkSecondary,
      surfaceContainerLowest: ColiTripColors.surfacePrimary,
      surfaceContainerLow: ColiTripColors.appBackground,
      surfaceContainer: ColiTripColors.surfaceSecondary,
      surfaceContainerHigh: ColiTripColors.surfaceSecondary,
      outline: ColiTripColors.borderStrong,
      outlineVariant: ColiTripColors.borderSubtle,
      scrim: ColiTripColors.overlayScrim,
    );
  }

  static ThemeData get light {
    final scheme = lightScheme;

    return ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      scaffoldBackgroundColor: ColiTripColors.appBackground,
      fontFamily: ColiTripTypography.fontFamily,
      textTheme: ColiTripTypography.textTheme(),
      splashFactory: InkSparkle.splashFactory,
      dividerTheme: const DividerThemeData(
        color: ColiTripColors.borderSubtle,
        thickness: ColiTripBorders.hairline,
        space: ColiTripBorders.hairline,
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: ColiTripColors.appBackground,
        surfaceTintColor: Colors.transparent,
        foregroundColor: ColiTripColors.inkPrimary,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        titleTextStyle: ColiTripTypography.sectionTitle,
      ),
      cardTheme: const CardThemeData(
        color: ColiTripColors.surfacePrimary,
        elevation: 0,
        margin: EdgeInsets.zero,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(
          borderRadius: ColiTripRadius.cardAll,
          side: ColiTripBorders.subtle,
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: ColiTripColors.brandPrimary,
          foregroundColor: ColiTripColors.inkInverse,
          disabledBackgroundColor: ColiTripColors.borderSubtle,
          disabledForegroundColor: ColiTripColors.inkTertiary,
          minimumSize: const Size(0, ColiTripControlSizes.buttonHeight),
          elevation: 0,
          shape: const RoundedRectangleBorder(borderRadius: ColiTripRadius.pillAll),
          textStyle: ColiTripTypography.labelLarge,
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: ColiTripColors.brandPrimary,
          backgroundColor: ColiTripColors.surfacePrimary,
          minimumSize: const Size(0, ColiTripControlSizes.buttonHeight),
          side: ColiTripBorders.strongSide,
          shape: const RoundedRectangleBorder(borderRadius: ColiTripRadius.pillAll),
          textStyle: ColiTripTypography.labelLarge,
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: ColiTripColors.brandPrimary,
          textStyle: ColiTripTypography.labelLarge,
        ),
      ),
      chipTheme: const ChipThemeData(
        backgroundColor: ColiTripColors.surfaceSecondary,
        selectedColor: ColiTripColors.brandPrimarySoft,
        side: BorderSide.none,
        labelStyle: ColiTripTypography.labelMedium,
        secondaryLabelStyle: ColiTripTypography.labelMedium,
        padding: EdgeInsets.symmetric(
          horizontal: ColiTripSpacing.s12,
          vertical: ColiTripSpacing.s8,
        ),
        shape: RoundedRectangleBorder(borderRadius: ColiTripRadius.pillAll),
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        backgroundColor: ColiTripColors.inkPrimary,
        contentTextStyle: ColiTripTypography.bodyMedium.copyWith(
          color: ColiTripColors.inkInverse,
        ),
        shape: const RoundedRectangleBorder(borderRadius: ColiTripRadius.mdAll),
      ),
      bottomSheetTheme: const BottomSheetThemeData(
        backgroundColor: ColiTripColors.surfacePrimary,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        modalBarrierColor: Color(0x730C111D),
        shape: RoundedRectangleBorder(borderRadius: ColiTripRadius.sheetTop),
      ),
      dialogTheme: const DialogThemeData(
        backgroundColor: ColiTripColors.surfacePrimary,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        shape: RoundedRectangleBorder(borderRadius: ColiTripRadius.lgAll),
        titleTextStyle: ColiTripTypography.sectionTitle,
        contentTextStyle: ColiTripTypography.bodyMedium,
      ),
      progressIndicatorTheme: const ProgressIndicatorThemeData(
        color: ColiTripColors.brandPrimary,
        linearTrackColor: ColiTripColors.borderSubtle,
        circularTrackColor: ColiTripColors.borderSubtle,
      ),
      textSelectionTheme: const TextSelectionThemeData(
        cursorColor: ColiTripColors.brandPrimary,
        selectionColor: ColiTripColors.brandPrimarySoft,
        selectionHandleColor: ColiTripColors.brandPrimary,
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: ColiTripColors.surfacePrimary,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        height: ColiTripControlSizes.navBarHeight,
        indicatorColor: ColiTripColors.brandPrimarySoft,
        indicatorShape:
            const RoundedRectangleBorder(borderRadius: ColiTripRadius.pillAll),
        labelTextStyle: WidgetStateProperty.resolveWith(
          (states) => ColiTripTypography.caption.copyWith(
            color: states.contains(WidgetState.selected)
                ? ColiTripColors.brandPrimary
                : ColiTripColors.inkTertiary,
            fontWeight: FontWeight.w600,
          ),
        ),
        iconTheme: WidgetStateProperty.resolveWith(
          (states) => IconThemeData(
            size: 24,
            color: states.contains(WidgetState.selected)
                ? ColiTripColors.brandPrimary
                : ColiTripColors.inkTertiary,
          ),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: ColiTripColors.surfaceSecondary,
        floatingLabelStyle: ColiTripTypography.labelMedium.copyWith(
          color: ColiTripColors.brandPrimary,
        ),
        labelStyle: ColiTripTypography.bodyMedium,
        hintStyle: ColiTripTypography.bodyMedium.copyWith(
          color: ColiTripColors.inkTertiary,
        ),
        helperStyle: ColiTripTypography.caption,
        errorStyle: ColiTripTypography.caption.copyWith(
          color: ColiTripColors.error,
        ),
        contentPadding: const EdgeInsets.symmetric(
          horizontal: ColiTripSpacing.s16,
          vertical: ColiTripSpacing.s16,
        ),
        enabledBorder: const OutlineInputBorder(
          borderRadius: ColiTripRadius.mdAll,
          borderSide: ColiTripBorders.subtle,
        ),
        border: const OutlineInputBorder(
          borderRadius: ColiTripRadius.mdAll,
          borderSide: ColiTripBorders.subtle,
        ),
        focusedBorder: const OutlineInputBorder(
          borderRadius: ColiTripRadius.mdAll,
          borderSide: ColiTripBorders.focus,
        ),
        errorBorder: const OutlineInputBorder(
          borderRadius: ColiTripRadius.mdAll,
          borderSide: BorderSide(color: ColiTripColors.error, width: ColiTripBorders.hairline),
        ),
        focusedErrorBorder: const OutlineInputBorder(
          borderRadius: ColiTripRadius.mdAll,
          borderSide: ColiTripBorders.errorSide,
        ),
        disabledBorder: OutlineInputBorder(
          borderRadius: ColiTripRadius.mdAll,
          borderSide: BorderSide(
            color: ColiTripColors.borderSubtle.withValues(alpha: 0.5),
          ),
        ),
      ),
    );
  }
}
