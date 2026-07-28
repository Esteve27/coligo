import 'package:flutter/widgets.dart';

/// Palette **« Ligne claire »** (PHASE 91-A3) — fondation couleur du design
/// system ColiTrip mobile.
///
/// Principes (voir 91-A2) :
///  - ~90 % de neutre clair ; la couleur est un **signal**, jamais un décor ;
///  - **bleu** = marque + action ; **cyan** = mouvement/progression uniquement ;
///  - **ambre** = gains / attention ponctuelle (jamais tous les montants) ;
///  - **rouge** = actions réellement destructives uniquement.
///
/// Aucune couleur ne doit être codée en dur ailleurs que dans ces fondations.
class ColiTripColors {
  ColiTripColors._();

  // --- Marque / action (bleu) ---
  static const Color brandPrimary = Color(0xFF0B5CD6);
  static const Color brandPrimaryPressed = Color(0xFF0A49AC);
  static const Color brandPrimarySoft = Color(0xFFE9F0FE);

  // --- Mouvement / progression (cyan) — usage restreint ---
  static const Color progressCyan = Color(0xFF06B6D4);
  static const Color progressCyanSoft = Color(0xFFE1F6FB);

  // --- Accent (ambre) — gains / attention ---
  static const Color accentAmber = Color(0xFFF59E0B);
  static const Color accentAmberSoft = Color(0xFFFDF3E2);

  // --- Fonds & surfaces ---
  /// Fond d'application : neutre clair (jamais bleu saturé).
  static const Color appBackground = Color(0xFFF5F6F8);
  static const Color surfacePrimary = Color(0xFFFFFFFF);
  static const Color surfaceSecondary = Color(0xFFF1F3F6);
  static const Color surfaceElevated = Color(0xFFFFFFFF);

  // --- Encre (textes) ---
  static const Color inkPrimary = Color(0xFF101828);
  static const Color inkSecondary = Color(0xFF475467);
  static const Color inkTertiary = Color(0xFF98A2B3);
  static const Color inkInverse = Color(0xFFFFFFFF);

  // --- Bordures ---
  static const Color borderSubtle = Color(0xFFEAECF0);
  static const Color borderStrong = Color(0xFFD0D5DD);

  // --- Sémantiques (paire : fort + fond doux) ---
  static const Color success = Color(0xFF067647);
  static const Color successSoft = Color(0xFFE7F6EC);
  static const Color warning = Color(0xFFB54708);
  static const Color warningSoft = Color(0xFFFDF3E2);
  static const Color error = Color(0xFFD92D20);
  static const Color errorSoft = Color(0xFFFDECEC);
  static const Color info = brandPrimary;
  static const Color infoSoft = brandPrimarySoft;

  // --- États ---
  static const Color disabled = Color(0xFF98A2B3);
  static const Color overlayScrim = Color(0xFF0C111D);
}
