import 'package:flutter/material.dart';

/// Thème visuel ColiGo mobile — **aligné sur le web ColiGo** (PHASE 72).
///
/// Identité : bleu → cyan premium, fond bleu très clair, cartes blanches
/// arrondies, bordures bleu pâle, ombres douces, boutons dégradé. Material 3
/// (Android + iOS). Les tokens reprennent les variables CSS du web
/// (`apps/web/src/app/globals.css` : `--primary #1565c0`, `--secondary #00b8d4`,
/// `--bg #eef4fb`, `--border #dce9f8`, dégradé bleu → cyan).
class ColiGoTheme {
  ColiGoTheme._();

  // --- Couleurs (marque recolorée violet/corail — PHASE 91-ROLLBACK) ---
  // Structure, dimensions et rôles inchangés vs aa6bd25 ; seules les valeurs
  // de marque (bleu → violet, cyan → corail) et leurs teintes claires changent.
  static const Color primary = Color(0xFF7A37E6); // violet principal
  static const Color primaryDark = Color(0xFF5E24C0);
  static const Color secondary = Color(0xFFFF5D73); // corail (ex-cyan)
  static const Color accent = Color(0xFFFF8F00); // ambre (web --accent) — conservé
  static const Color scaffoldBg = Color(0xFFF6F4FD);
  static const Color surface = Colors.white;
  static const Color surfaceSoft = Color(0xFFFAF8FE);
  static const Color border = Color(0xFFE7E1F5);
  static const Color textStrong = Color(0xFF0C2340); // encre historique (contraste)
  static const Color textMuted = Color(0xFF667085);
  static const Color success = Color(0xFF16A34A); // sémantique — conservé
  static const Color danger = Color(0xFFDC2626); // sémantique — conservé

  /// Voile violet très clair pour icônes / puces (fond des avatars ronds).
  static const Color tintBlue = Color(0xFFEEE8FB);

  // --- Dégradé signature violet → corail (headers, CTA principales) ---
  static const List<Color> brandGradient = [Color(0xFF7A37E6), Color(0xFFFF5D73)];

  static const LinearGradient headerGradient = LinearGradient(
    colors: brandGradient,
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
  );

  // --- Rayons / espacements ---
  static const double radiusSm = 14;
  static const double radiusCard = 22;
  static const double radiusLg = 28;
  static const double radiusPill = 999;
  static const double gap = 16;

  /// Largeur maximale de contenu — **rendu téléphone premium** : sur desktop
  /// Chrome l'écran est centré comme une vraie app mobile (≈ 448 px).
  static const double maxContentWidth = 448;

  // --- Ombres ---
  static List<BoxShadow> get softShadow => [
        BoxShadow(
          color: const Color(0xFF0F172A).withValues(alpha: 0.06),
          blurRadius: 30,
          offset: const Offset(0, 16),
        ),
      ];

  static List<BoxShadow> get cardShadow => [
        BoxShadow(
          color: const Color(0xFF0B2545).withValues(alpha: 0.05),
          blurRadius: 22,
          offset: const Offset(0, 10),
        ),
      ];

  static List<BoxShadow> get brandShadow => [
        BoxShadow(
          color: primary.withValues(alpha: 0.28),
          blurRadius: 26,
          offset: const Offset(0, 14),
        ),
      ];

  static ThemeData get light {
    final scheme = ColorScheme.fromSeed(
      seedColor: primary,
      primary: primary,
      secondary: secondary,
      surface: surface,
    );

    return ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      scaffoldBackgroundColor: scaffoldBg,
      fontFamily: 'Inter',
      splashFactory: InkRipple.splashFactory,
      dividerTheme: const DividerThemeData(
        color: border,
        thickness: 1,
        space: 1,
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: scaffoldBg,
        surfaceTintColor: Colors.transparent,
        foregroundColor: textStrong,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        titleTextStyle: TextStyle(
          color: textStrong,
          fontFamily: 'Inter',
          fontSize: 20,
          fontWeight: FontWeight.w800,
        ),
      ),
      cardTheme: CardThemeData(
        color: surface,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(radiusCard),
          side: const BorderSide(color: border),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: primary,
          foregroundColor: Colors.white,
          minimumSize: const Size.fromHeight(54),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(radiusPill),
          ),
          textStyle: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: primary,
          backgroundColor: surface,
          minimumSize: const Size.fromHeight(54),
          side: const BorderSide(color: border),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(radiusPill),
          ),
          textStyle: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: primary,
          textStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
        ),
      ),
      floatingActionButtonTheme: const FloatingActionButtonThemeData(
        backgroundColor: primary,
        foregroundColor: Colors.white,
        elevation: 3,
        extendedTextStyle: TextStyle(fontWeight: FontWeight.w800, fontSize: 14),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: surface,
        surfaceTintColor: Colors.transparent,
        elevation: 8,
        height: 66,
        indicatorColor: tintBlue,
        labelTextStyle: WidgetStateProperty.resolveWith(
          (states) => TextStyle(
            fontWeight: FontWeight.w700,
            fontSize: 12,
            color: states.contains(WidgetState.selected)
                ? primary
                : textMuted,
          ),
        ),
        iconTheme: WidgetStateProperty.resolveWith(
          (states) => IconThemeData(
            size: 22,
            color: states.contains(WidgetState.selected) ? primary : textMuted,
          ),
        ),
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        backgroundColor: textStrong,
        contentTextStyle: const TextStyle(
          color: Colors.white,
          fontWeight: FontWeight.w600,
        ),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(radiusSm),
        ),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: tintBlue,
        side: BorderSide.none,
        labelStyle: const TextStyle(
          color: primary,
          fontWeight: FontWeight.w700,
          fontSize: 12,
        ),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(radiusPill),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: surfaceSoft,
        floatingLabelStyle: const TextStyle(
          color: primary,
          fontWeight: FontWeight.w700,
        ),
        labelStyle: const TextStyle(color: textMuted, fontWeight: FontWeight.w600),
        contentPadding:
            const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(radiusSm),
          borderSide: const BorderSide(color: border),
        ),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(radiusSm),
          borderSide: const BorderSide(color: border),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(radiusSm),
          borderSide: const BorderSide(color: primary, width: 1.6),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(radiusSm),
          borderSide: const BorderSide(color: danger),
        ),
        focusedErrorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(radiusSm),
          borderSide: const BorderSide(color: danger, width: 1.6),
        ),
      ),
    );
  }
}
