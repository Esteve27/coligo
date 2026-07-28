import 'package:flutter/widgets.dart';

/// Tokens de mouvement (PHASE 91-A3). Le mouvement guide, il ne divertit pas :
/// 150–350 ms, easing emphasized, jamais de rebond ni de particules.
class ColiTripMotion {
  ColiTripMotion._();

  static const Duration instant = Duration.zero;
  static const Duration fast = Duration(milliseconds: 150);
  static const Duration standard = Duration(milliseconds: 250);
  static const Duration page = Duration(milliseconds: 320);

  /// Décalage d'entrée d'un élément qui apparaît (léger glissement vertical).
  static const double enterOffset = 8;

  /// Retard entre deux éléments d'une entrée en cascade.
  static const Duration stagger = Duration(milliseconds: 40);

  static const Curve standardCurve = Curves.easeOutCubic;

  /// Courbe « emphasized » Material 3 (entrées marquantes).
  static const Curve emphasizedCurve = Cubic(0.2, 0, 0, 1);

  /// Durée effective en respectant la préférence « réduire les animations ».
  static Duration resolve(BuildContext context, Duration base) {
    return MediaQuery.maybeOf(context)?.disableAnimations ?? false
        ? Duration.zero
        : base;
  }

  /// Vrai si l'utilisateur a demandé la réduction des animations.
  static bool reduced(BuildContext context) =>
      MediaQuery.maybeOf(context)?.disableAnimations ?? false;
}
