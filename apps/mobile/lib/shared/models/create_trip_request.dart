import '../../core/pricing/coligo_pricing.dart';

/// Requête de création de trajet — mappe le payload attendu par `POST /trips`.
///
/// Le DTO backend exige de nombreux montants pré-calculés : on les dérive via
/// [ColigoPricing] (même formule que le web) en USD, `exchangeRateFromUsd = 1`.
/// L'écran ne fournit que les champs saisis par l'utilisateur.
class CreateTripRequest {
  const CreateTripRequest({
    required this.travelerId,
    required this.departureCountry,
    required this.departureCity,
    required this.arrivalCountry,
    required this.arrivalCity,
    required this.departureDate,
    required this.arrivalDate,
    required this.availableWeightKg,
    this.customPricePerKgUsd,
    this.notes,
  });

  final String travelerId;
  final String departureCountry;
  final String departureCity;
  final String arrivalCountry;
  final String arrivalCity;

  /// Format ISO `yyyy-MM-dd`.
  final String departureDate;
  final String arrivalDate;

  final double availableWeightKg;

  /// Prix/kg personnalisé (USD) ; `null` ⇒ prix par défaut ColiGo.
  final double? customPricePerKgUsd;
  final String? notes;

  Map<String, dynamic> toJson() {
    final pricing = ColigoPricing.computeTrip(
      availableWeightKg: availableWeightKg,
      customPricePerKgUsd: customPricePerKgUsd,
    );

    return {
      'travelerId': travelerId,
      'departureCountry': departureCountry,
      'departureCity': departureCity,
      'arrivalCountry': arrivalCountry,
      'arrivalCity': arrivalCity,
      'departureDate': departureDate,
      'arrivalDate': arrivalDate,
      'availableWeightKg': availableWeightKg,
      'pricePerKgLocal': pricing.pricePerKgUsd,
      'pricePerKgCurrency': ColigoPricing.pricingCurrency,
      'pricePerKgUsd': pricing.pricePerKgUsd,
      'grossAmountLocal': pricing.senderTotalUsd,
      'platformCommissionRate': pricing.platformCommissionRate,
      'platformFeeLocal': pricing.platformFeeUsd,
      'travelerPayoutLocal': pricing.travelerPayoutUsd,
      'grossAmountUsd': pricing.senderTotalUsd,
      'platformFeeUsd': pricing.platformFeeUsd,
      'travelerPayoutUsd': pricing.travelerPayoutUsd,
      'paymentCurrency': ColigoPricing.pricingCurrency,
      'exchangeRateFromUsd': 1,
      if (notes != null && notes!.isNotEmpty) 'notes': notes,
    };
  }
}
