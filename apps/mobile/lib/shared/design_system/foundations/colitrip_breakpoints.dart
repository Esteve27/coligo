/// Points de rupture (PHASE 91-A3). L'app est mobile-first ; au-delà de
/// [compact] le contenu reste centré à [ColiTripControlSizes.maxContentWidth].
class ColiTripBreakpoints {
  ColiTripBreakpoints._();

  /// Largeur en deçà de laquelle on considère un écran étroit.
  static const double narrow = 360;

  /// Frontière compact / large.
  static const double compact = 600;
}
