// Tests de la tarification trajet (miroir de apps/web/src/lib/pricing.ts) et du
// mapping du payload CreateTripRequest.

import 'package:flutter_test/flutter_test.dart';

import 'package:coligo_mobile/core/pricing/coligo_pricing.dart';
import 'package:coligo_mobile/shared/models/create_trip_request.dart';

void main() {
  group('ColigoPricing.computeTrip', () {
    test('utilise le tarif par défaut (9.99) quand aucun prix custom', () {
      final p = ColigoPricing.computeTrip(availableWeightKg: 5);
      expect(p.pricePerKgUsd, 9.99);
      // transport = 5 * 9.99 = 49.95 ; commission 20% = 9.99
      expect(p.senderTotalUsd, 49.95);
      expect(p.platformFeeUsd, 9.99);
      expect(p.travelerPayoutUsd, 39.96);
      expect(p.platformCommissionRate, 0.20);
    });

    test('utilise le prix personnalisé quand valide', () {
      final p =
          ColigoPricing.computeTrip(availableWeightKg: 10, customPricePerKgUsd: 20);
      expect(p.pricePerKgUsd, 20);
      expect(p.senderTotalUsd, 200);
      expect(p.platformFeeUsd, 40);
      expect(p.travelerPayoutUsd, 160);
    });

    test('ignore un prix custom <= 0 et retombe sur le défaut', () {
      final p =
          ColigoPricing.computeTrip(availableWeightKg: 1, customPricePerKgUsd: 0);
      expect(p.pricePerKgUsd, 9.99);
    });
  });

  group('CreateTripRequest.toJson', () {
    test('produit un payload complet avec montants dérivés et USD', () {
      final json = const CreateTripRequest(
        travelerId: 'u-1',
        departureCountry: 'Canada',
        departureCity: 'Montréal - YUL',
        arrivalCountry: 'Benin',
        arrivalCity: 'Cotonou - COO',
        departureDate: '2026-08-01',
        arrivalDate: '2026-08-02',
        availableWeightKg: 5,
      ).toJson();

      expect(json['travelerId'], 'u-1');
      expect(json['paymentCurrency'], 'USD');
      expect(json['exchangeRateFromUsd'], 1);
      expect(json['pricePerKgUsd'], 9.99);
      expect(json['grossAmountUsd'], 49.95);
      expect(json['travelerPayoutUsd'], 39.96);
      // notes vide => champ absent (whitelist stricte backend)
      expect(json.containsKey('notes'), isFalse);
    });
  });
}
