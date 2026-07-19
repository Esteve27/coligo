// Tests de parsing des modèles secondaires : notification, KYC, support.

import 'package:flutter_test/flutter_test.dart';

import 'package:coligo_mobile/shared/models/kyc_status.dart';
import 'package:coligo_mobile/shared/models/notification_item.dart';
import 'package:coligo_mobile/shared/models/support_ticket.dart';

void main() {
  group('NotificationItem.fromJson', () {
    test('détecte lu / non lu via le statut', () {
      final unread = NotificationItem.fromJson({
        'id': 'n-1',
        'title': 'Réservation acceptée',
        'message': 'Votre colis part bientôt',
        'status': 'unread',
        'createdAt': '2026-07-19T10:00:00.000Z',
      });
      final read = NotificationItem.fromJson({'id': 'n-2', 'status': 'read'});

      expect(unread.isRead, isFalse);
      expect(unread.title, 'Réservation acceptée');
      expect(read.isRead, isTrue);
    });
  });

  group('KycStatusModel.fromJson', () {
    test('parse un dossier soumis', () {
      final k = KycStatusModel.fromJson({
        'status': 'rejected',
        'documentType': 'passport',
        'rejectionReason': 'Document illisible',
        'reviewedAt': '2026-07-19T12:00:00.000Z',
      });
      expect(k.status, 'rejected');
      expect(k.hasSubmission, isTrue);
      expect(k.rejectionReason, 'Document illisible');
    });

    test('un modèle vide = aucun dossier', () {
      const k = KycStatusModel();
      expect(k.hasSubmission, isFalse);
      expect(k.status, isNull);
    });
  });

  group('SupportTicket + CreateSupportTicketRequest', () {
    test('parse un ticket', () {
      final t = SupportTicket.fromJson({
        'id': 't-1',
        'subject': 'Problème de livraison',
        'category': 'booking',
        'status': 'open',
        'priority': 'high',
        'createdAt': '2026-07-19T10:00:00.000Z',
      });
      expect(t.subject, 'Problème de livraison');
      expect(t.category, 'booking');
      expect(t.status, 'open');
    });

    test('le payload de création omet la priorité si absente', () {
      final json = const CreateSupportTicketRequest(
        category: 'account',
        subject: 'Sujet',
        description: 'Description',
      ).toJson();
      expect(json['category'], 'account');
      expect(json.containsKey('priority'), isFalse);
    });
  });
}
