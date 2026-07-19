import 'package:flutter/material.dart';

/// Thème visuel ColiGo mobile, aligné sur le web validé (bleu/cyan, cartes
/// blanches arrondies, fond très clair, boutons premium). Compatible Android/iOS
/// (Material 3, s'adapte aux deux plateformes).
class ColiGoTheme {
  ColiGoTheme._();

  // --- Couleurs (mêmes valeurs que le web) ---
  static const Color primary = Color(0xFF0B6EE8); // bleu principal
  static const Color primaryDark = Color(0xFF0A53C4);
  static const Color secondary = Color(0xFF06B6D4); // cyan
  static const Color scaffoldBg = Color(0xFFF3F8FF);
  static const Color surface = Colors.white;
  static const Color border = Color(0xFFD2E4FA);
  static const Color textStrong = Color(0xFF0A1F3F);
  static const Color textMuted = Color(0xFF5B6B86);
  static const Color success = Color(0xFF16A34A);
  static const Color danger = Color(0xFFDC2626);

  // --- Rayons / ombres ---
  static const double radiusCard = 22;
  static const double radiusPill = 999;
  static const double gap = 16;

  static List<BoxShadow> get softShadow => [
        BoxShadow(
          color: const Color(0xFF0F172A).withValues(alpha: 0.06),
          blurRadius: 30,
          offset: const Offset(0, 18),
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
      appBarTheme: const AppBarTheme(
        backgroundColor: scaffoldBg,
        foregroundColor: textStrong,
        elevation: 0,
        centerTitle: false,
      ),
      cardTheme: CardThemeData(
        color: surface,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(radiusCard),
          side: const BorderSide(color: border),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: primary,
          foregroundColor: Colors.white,
          minimumSize: const Size.fromHeight(52),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(radiusPill),
          ),
          textStyle: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: primaryDark,
          minimumSize: const Size.fromHeight(52),
          side: const BorderSide(color: border),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(radiusPill),
          ),
          textStyle: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: surface,
        indicatorColor: const Color(0xFFEAF4FF),
        labelTextStyle: WidgetStateProperty.all(
          const TextStyle(fontWeight: FontWeight.w700, fontSize: 12),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: const Color(0xFFF8FBFF),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: border),
        ),
      ),
    );
  }
}
