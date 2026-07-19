// Tests de parsing du modèle Booking (relations imbriquées, tolérance).

import 'package:flutter_test/flutter_test.dart';

import 'package:coligo_mobile/shared/models/booking.dart';

void main() {
  group('Booking.fromJson', () {
    test('parse une réservation avec colis et trajet imbriqués', () {
      final b = Booking.fromJson({
        'id': '1ab743c4-0000-0000-0000-000000000000',
        'status': 'pending',
        'paymentStatus': 'unpaid',
        'currency': 'USD',
        'priceUsd': 18.99,
        'travelerPayoutUsd': 11.90,
        'senderId': 'u-1',
        'travelerId': 'u-2',
        'sender': {'firstName': 'Ada', 'lastName': 'Lovelace'},
        'traveler': {'firstName': 'Grace', 'lastName': 'Hopper'},
        'pickupCode': 'ABC123',
        'deliveryCode': 'XYZ789',
        'parcel': {'id': 'p-1', 'title': 'Docs', 'weightKg': 2},
        'trip': {'id': 't-1', 'availableWeightKg': 10},
        'createdAt': '2026-07-19T10:00:00.000Z',
      });

      expect(b.id, '1ab743c4-0000-0000-0000-000000000000');
      expect(b.shortRef, '1AB743C4');
      expect(b.status, 'pending');
      expect(b.paymentStatus, 'unpaid');
      expect(b.priceUsd, 18.99);
      expect(b.senderName, 'Ada Lovelace');
      expect(b.travelerName, 'Grace Hopper');
      expect(b.pickupCode, 'ABC123');
      expect(b.parcel?.title, 'Docs');
      expect(b.trip?.availableWeightKg, 10);
    });

    test('tolère une réservation minimale', () {
      final b = Booking.fromJson({'id': 'short'});
      expect(b.id, 'short');
      expect(b.shortRef, 'SHORT');
      expect(b.parcel, isNull);
      expect(b.trip, isNull);
      expect(b.priceUsd, isNull);
    });
  });
}
