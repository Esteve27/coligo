// Tests de parsing des modèles Message et Conversation.

import 'package:flutter_test/flutter_test.dart';

import 'package:coligo_mobile/shared/models/conversation.dart';
import 'package:coligo_mobile/shared/models/message.dart';

void main() {
  group('Message.fromJson', () {
    test('parse un message et détecte l\'expéditeur courant', () {
      final m = Message.fromJson({
        'id': 'm-1',
        'bookingId': 'b-1',
        'senderId': 'u-1',
        'recipientId': 'u-2',
        'content': 'Bonjour',
        'isRead': true,
        'sender': {'firstName': 'Ada', 'lastName': 'Lovelace'},
        'createdAt': '2026-07-19T10:00:00.000Z',
      });

      expect(m.id, 'm-1');
      expect(m.content, 'Bonjour');
      expect(m.isRead, isTrue);
      expect(m.senderName, 'Ada Lovelace');
      expect(m.isMine('u-1'), isTrue);
      expect(m.isMine('u-2'), isFalse);
      expect(m.isMine(null), isFalse);
    });

    test('tolère un message minimal', () {
      final m = Message.fromJson({'id': 'm-2'});
      expect(m.content, isNull);
      expect(m.isRead, isFalse);
      expect(m.createdAt, isNull);
    });
  });

  group('Conversation.fromJson', () {
    test('parse une conversation avec dernier message et non-lus', () {
      final c = Conversation.fromJson({
        'bookingId': 'b-1',
        'booking': {'id': 'b-1', 'status': 'pending'},
        'lastMessage': {'content': 'À bientôt'},
        'unreadCount': 3,
        'otherUser': {'firstName': 'Grace', 'lastName': 'Hopper'},
        'updatedAt': '2026-07-19T12:00:00.000Z',
      });

      expect(c.bookingId, 'b-1');
      expect(c.booking?.status, 'pending');
      expect(c.lastMessage, 'À bientôt');
      expect(c.unreadCount, 3);
      expect(c.otherUserName, 'Grace Hopper');
      expect(c.lastMessageAt, isNotNull);
    });

    test('tolère une conversation sans message', () {
      final c = Conversation.fromJson({'bookingId': 'b-9'});
      expect(c.bookingId, 'b-9');
      expect(c.lastMessage, isNull);
      expect(c.unreadCount, 0);
    });
  });
}
