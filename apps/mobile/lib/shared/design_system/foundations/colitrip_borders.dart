import 'package:flutter/widgets.dart';
import 'colitrip_colors.dart';

/// Bordures « ligne claire » (PHASE 91-A3) : le trait, pas l'ombre, structure.
class ColiTripBorders {
  ColiTripBorders._();

  /// Épaisseur d'un filet standard (1 logical px).
  static const double hairline = 1;

  /// Épaisseur d'un contour actif / focus.
  static const double strong = 1.5;

  static const BorderSide subtle = BorderSide(
    color: ColiTripColors.borderSubtle,
    width: hairline,
  );

  static const BorderSide strongSide = BorderSide(
    color: ColiTripColors.borderStrong,
    width: hairline,
  );

  static const BorderSide focus = BorderSide(
    color: ColiTripColors.brandPrimary,
    width: strong,
  );

  static const BorderSide errorSide = BorderSide(
    color: ColiTripColors.error,
    width: strong,
  );

  static const Border allSubtle = Border.fromBorderSide(subtle);
}
