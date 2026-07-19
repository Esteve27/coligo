// Tests unitaires du modèle utilisateur mobile (parsing tolérant).

import 'package:flutter_test/flutter_test.dart';

import 'package:coligo_mobile/shared/models/auth_user.dart';

void main() {
  group('AuthUser.fromJson', () {
    test('parse un profil complet', () {
      final user = AuthUser.fromJson({
        'id': 'u-123',
        'firstName': 'Ada',
        'lastName': 'Lovelace',
        'email': 'ada@example.com',
        'phone': '+15145550000',
        'country': 'Canada',
        'city': 'Montreal',
        'isKycVerified': true,
        'trustScore': 72,
        'role': 'user',
      });

      expect(user.id, 'u-123');
      expect(user.displayName, 'Ada Lovelace');
      expect(user.email, 'ada@example.com');
      expect(user.phone, '+15145550000');
      expect(user.isKycVerified, isTrue);
      expect(user.trustScore, 72);
      expect(user.isAdmin, isFalse);
    });

    test('tolère les champs manquants sans planter', () {
      final user = AuthUser.fromJson({'id': 42});

      expect(user.id, '42');
      expect(user.firstName, '');
      expect(user.email, '');
      expect(user.phone, isNull);
      expect(user.isKycVerified, isFalse);
      expect(user.trustScore, isNull);
    });

    test('détecte le rôle admin', () {
      final user = AuthUser.fromJson({'id': '1', 'role': 'admin'});
      expect(user.isAdmin, isTrue);
    });
  });
}
