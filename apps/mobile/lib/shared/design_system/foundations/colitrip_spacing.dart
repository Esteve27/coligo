/// Échelle d'espacement 4-pt (PHASE 91-A3). La respiration prime : l'espace
/// remplace la bordure dans la majorité des cas.
class ColiTripSpacing {
  ColiTripSpacing._();

  static const double s4 = 4;
  static const double s8 = 8;
  static const double s12 = 12;
  static const double s16 = 16;
  static const double s20 = 20;
  static const double s24 = 24;
  static const double s32 = 32;
  static const double s40 = 40;
  static const double s48 = 48;
  static const double s56 = 56;

  // --- Sémantiques ---
  /// Marge horizontale standard d'un écran.
  static const double screenHMargin = s16;

  /// Espace vertical entre deux sections d'un écran.
  static const double sectionGap = s24;

  /// Padding interne d'une carte objet.
  static const double cardPadding = s16;

  /// Espace entre une icône et son libellé.
  static const double iconTextGap = s8;
}
