import 'package:flutter/widgets.dart';

/// Rayons différenciés (PHASE 91-A3) : la forme porte du sens.
///  - capsule → action ; large/card → objet tangible ; cercle → avatar.
class ColiTripRadius {
  ColiTripRadius._();

  static const double sm = 10;
  static const double md = 14;
  static const double lg = 20;
  static const double card = 20;
  static const double sheet = 28;
  static const double pill = 999;

  static const BorderRadius smAll = BorderRadius.all(Radius.circular(sm));
  static const BorderRadius mdAll = BorderRadius.all(Radius.circular(md));
  static const BorderRadius lgAll = BorderRadius.all(Radius.circular(lg));
  static const BorderRadius cardAll = BorderRadius.all(Radius.circular(card));
  static const BorderRadius pillAll = BorderRadius.all(Radius.circular(pill));

  static const BorderRadius sheetTop = BorderRadius.vertical(
    top: Radius.circular(sheet),
  );
}
