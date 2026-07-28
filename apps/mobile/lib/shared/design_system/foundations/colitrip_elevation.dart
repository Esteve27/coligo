import 'package:flutter/widgets.dart';
import 'colitrip_colors.dart';

/// Profondeur « ligne claire » (PHASE 91-A3).
///
/// Interdits : ombres Material lourdes, `BackdropFilter`/blur systématique,
/// glassmorphism. La profondeur naît d'abord de l'espace et du trait ; l'ombre
/// reste un filet diffus, réservé aux surfaces réellement flottantes.
class ColiTripElevation {
  ColiTripElevation._();

  /// Repos : carte objet posée sur le fond. Quasi imperceptible.
  static List<BoxShadow> get rest => [
        BoxShadow(
          color: ColiTripColors.overlayScrim.withValues(alpha: 0.05),
          blurRadius: 12,
          offset: const Offset(0, 2),
        ),
      ];

  /// Flottant : bottom nav, sheets, éléments détachés du flux.
  static List<BoxShadow> get floating => [
        BoxShadow(
          color: ColiTripColors.overlayScrim.withValues(alpha: 0.1),
          blurRadius: 24,
          offset: const Offset(0, 8),
        ),
      ];

  /// Aucune ombre (séparation par l'espace / le trait uniquement).
  static const List<BoxShadow> none = <BoxShadow>[];
}
