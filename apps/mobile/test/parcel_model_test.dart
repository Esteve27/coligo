// Tests de parsing du modèle Parcel (tolérance aux champs manquants).

import 'package:flutter_test/flutter_test.dart';

import 'package:coligo_mobile/shared/models/parcel.dart';

void main() {
  group('Parcel.fromJson', () {
    test('parse un colis complet', () {
      final p = Parcel.fromJson({
        'id': 'p-1',
        'senderId': 'u-9',
        'title': 'Documents',
        'category': 'documents',
        'description': 'Papiers importants',
        'weightKg': 2.5,
        'declaredValueLocal': 100,
        'declaredValueCurrency': 'CAD',
        'departureCountry': 'Canada',
        'departureCity': 'Montréal - YUL',
        'arrivalCountry': 'Benin',
        'arrivalCity': 'Cotonou - COO',
        'status': 'published',
        'createdAt': '2026-07-19T10:00:00.000Z',
      });

      expect(p.id, 'p-1');
      expect(p.senderId, 'u-9');
      expect(p.weightKg, 2.5);
      expect(p.declaredValueCurrency, 'CAD');
      expect(p.status, 'published');
      expect(p.createdAt, isNotNull);
      expect(p.hasRoute, isTrue);
    });

    test('tolère un colis minimal (destinataire masqué, champs absents)', () {
      final p = Parcel.fromJson({'id': 42});
      expect(p.id, '42');
      expect(p.title, isNull);
      expect(p.weightKg, isNull);
      expect(p.createdAt, isNull);
      expect(p.hasRoute, isFalse);
    });

    test('parse un poids fourni en chaîne', () {
      final p = Parcel.fromJson({'id': 'x', 'weightKg': '3.2'});
      expect(p.weightKg, 3.2);
    });
  });
}
