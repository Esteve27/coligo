/// Tarification ColiGo côté client — **mirroir exact** de `apps/web/src/lib/pricing.ts`.
///
/// Le trajet transporte des montants pré-calculés (le DTO backend les exige).
/// On reproduit donc la même formule que le web pour rester cohérent, en USD
/// (`exchangeRateFromUsd = 1`). Aucune règle inventée.
class ColigoPricing {
  const ColigoPricing._();

  static const double defaultPricePerKgUsd = 9.99;
  static const double platformFixedFeeUsd = 0;
  static const double platformCommissionRate = 0.20;
  static const String pricingCurrency = 'USD';

  static double _round(double v) => double.parse(v.toStringAsFixed(2));

  /// Prix/kg effectif : le prix personnalisé s'il est valide (> 0), sinon le défaut.
  static double effectivePricePerKgUsd(double? pricePerKgUsd) {
    final value = pricePerKgUsd ?? 0;
    if (!value.isFinite || value <= 0) return defaultPricePerKgUsd;
    return value;
  }

  /// Calcule tous les champs financiers attendus par `POST /trips`.
  static TripPricing computeTrip({
    required double availableWeightKg,
    double? customPricePerKgUsd,
  }) {
    final pricePerKgUsd = effectivePricePerKgUsd(customPricePerKgUsd);
    final transportPriceUsd = availableWeightKg * pricePerKgUsd;
    final platformCommissionUsd = transportPriceUsd * platformCommissionRate;
    final platformFeeUsd = platformCommissionUsd + platformFixedFeeUsd;
    final senderTotalUsd = transportPriceUsd + platformFixedFeeUsd;
    final travelerPayoutUsd = transportPriceUsd - platformCommissionUsd;

    return TripPricing(
      pricePerKgUsd: _round(pricePerKgUsd),
      platformCommissionRate: platformCommissionRate,
      platformFeeUsd: _round(platformFeeUsd),
      senderTotalUsd: _round(senderTotalUsd),
      travelerPayoutUsd: _round(travelerPayoutUsd),
    );
  }
}

/// Résultat de tarification d'un trajet, prêt à mapper sur le DTO backend.
class TripPricing {
  const TripPricing({
    required this.pricePerKgUsd,
    required this.platformCommissionRate,
    required this.platformFeeUsd,
    required this.senderTotalUsd,
    required this.travelerPayoutUsd,
  });

  final double pricePerKgUsd;
  final double platformCommissionRate;
  final double platformFeeUsd;
  final double senderTotalUsd;
  final double travelerPayoutUsd;
}
