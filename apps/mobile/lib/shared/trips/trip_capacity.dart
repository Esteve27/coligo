import '../design_system/foundations/colitrip_tone.dart';

/// État de présentation de la capacité d'un trajet (PHASE 91-E).
enum TripCapacityState { available, low, full }

/// Présentation de la **capacité disponible** d'un trajet — helper **pur**.
///
/// ⚠️ Le modèle `Trip` mobile n'expose que `availableWeightKg` (capacité déjà
/// **calculée par le backend**, après réservations). On ne recalcule donc **rien**
/// et on n'invente ni total ni réservé : on ne fait que **qualifier visuellement**
/// la valeur restante. Le seuil « faible » (< 2 kg) est un pur choix de
/// présentation, pas une règle métier.
class TripCapacity {
  const TripCapacity._(this.availableKg, this.state);

  final double? availableKg;
  final TripCapacityState state;

  static const double lowThresholdKg = 2;

  bool get isFull => state == TripCapacityState.full;
  bool get isLow => state == TripCapacityState.low;

  static TripCapacity of(double? availableKg) {
    if (availableKg == null) {
      return const TripCapacity._(null, TripCapacityState.available);
    }
    if (availableKg <= 0) {
      return TripCapacity._(availableKg, TripCapacityState.full);
    }
    if (availableKg < lowThresholdKg) {
      return TripCapacity._(availableKg, TripCapacityState.low);
    }
    return TripCapacity._(availableKg, TripCapacityState.available);
  }

  /// Tonalité « Ligne claire » : encre/neutre pour une capacité normale, ambre
  /// si faible, rouge si complet (aucune capacité restante).
  ColiTripTone get tone => switch (state) {
        TripCapacityState.available => ColiTripTone.neutral,
        TripCapacityState.low => ColiTripTone.warning,
        TripCapacityState.full => ColiTripTone.danger,
      };
}
