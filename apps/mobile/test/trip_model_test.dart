// Tests de parsing du modèle Trip (dont le voyageur imbriqué).

import 'package:flutter_test/flutter_test.dart';

import 'package:coligo_mobile/shared/models/trip.dart';

void main() {
  group('Trip.fromJson', () {
    test('parse un trajet complet avec voyageur', () {
      final t = Trip.fromJson({
        'id': 't-1',
        'travelerId': 'u-3',
        'traveler': {'firstName': 'Grace', 'lastName': 'Hopper'},
        'departureCountry': 'Canada',
        'departureCity': 'Montréal - YUL',
        'arrivalCountry': 'France',
        'arrivalCity': 'Paris - CDG',
        'departureDate': '2026-08-01',
        'arrivalDate': '2026-08-02',
        'availableWeightKg': 10,
        'pricePerKgUsd': 9.99,
        'status': 'published',
      });

      expect(t.id, 't-1');
      expect(t.travelerId, 'u-3');
      expect(t.travelerName, 'Grace Hopper');
      expect(t.availableWeightKg, 10);
      expect(t.pricePerKgUsd, 9.99);
      expect(t.departureDate, isNotNull);
      expect(t.status, 'published');
    });

    test('tolère un trajet sans voyageur ni dates', () {
      final t = Trip.fromJson({'id': 't-2'});
      expect(t.id, 't-2');
      expect(t.travelerName, isNull);
      expect(t.departureDate, isNull);
      expect(t.availableWeightKg, isNull);
    });
  });
}
