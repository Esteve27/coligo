// Tests notifications in-app : compteur non lus, parsing `data`, navigation.
// Faux ApiClient, aucun réseau.

import 'package:flutter_test/flutter_test.dart';

import 'package:coligo_mobile/core/config/app_config.dart';
import 'package:coligo_mobile/core/network/api_client.dart';
import 'package:coligo_mobile/core/storage/secure_storage.dart';
import 'package:coligo_mobile/features/notifications/notification_navigation.dart';
import 'package:coligo_mobile/features/notifications/notification_service.dart';
import 'package:coligo_mobile/shared/models/notification_item.dart';

class _FakeApiClient extends ApiClient {
  _FakeApiClient(this._response, {this.patchThrows = false})
      : super(config: AppConfig.resolve(), storage: SecureStorage());

  final Object? _response;
  final bool patchThrows;
  final List<String> calls = [];

  @override
  Future<dynamic> get(String path, {Map<String, dynamic>? query}) async {
    calls.add('GET $path');
    return _response;
  }

  @override
  Future<dynamic> patch(String path, {Object? body}) async {
    calls.add('PATCH $path');
    if (patchThrows) throw Exception('network down');
    return null;
  }
}

NotificationItem _notif({String? type, Map<String, dynamic>? data}) =>
    NotificationItem(id: 'n1', type: type, data: data);

void main() {
  group('NotificationService.getUnreadCount', () {
    test('appelle /notifications/me/unread-count et parse { unread }', () async {
      final api = _FakeApiClient({'unread': 7});
      final count = await NotificationService(api).getUnreadCount();
      expect(api.calls, contains('GET /notifications/me/unread-count'));
      expect(count, 7);
    });

    test('corps inattendu → 0 (tolérant)', () async {
      expect(await NotificationService(_FakeApiClient(null)).getUnreadCount(), 0);
      expect(
          await NotificationService(_FakeApiClient(const [])).getUnreadCount(),
          0);
    });

    test('map sans clé unread → 0 ; unread String → parsé', () async {
      expect(
          await NotificationService(_FakeApiClient({'foo': 1})).getUnreadCount(),
          0);
      expect(
          await NotificationService(_FakeApiClient({'unread': '12'}))
              .getUnreadCount(),
          12);
      expect(
          await NotificationService(_FakeApiClient({'unread': 'x'}))
              .getUnreadCount(),
          0);
    });
  });

  group('NotificationService mark read (endpoints + propagation erreur)', () {
    test('markAsRead → PATCH /notifications/:id/read', () async {
      final api = _FakeApiClient(null);
      await NotificationService(api).markAsRead('n9');
      expect(api.calls, contains('PATCH /notifications/n9/read'));
    });

    test('markAllAsRead → PATCH /notifications/me/read-all', () async {
      final api = _FakeApiClient(null);
      await NotificationService(api).markAllAsRead();
      expect(api.calls, contains('PATCH /notifications/me/read-all'));
    });

    test('erreur réseau propagée (gérée proprement par l’UI)', () async {
      final api = _FakeApiClient(null, patchThrows: true);
      final service = NotificationService(api);
      expect(() => service.markAsRead('n1'), throwsA(isA<Exception>()));
      expect(() => service.markAllAsRead(), throwsA(isA<Exception>()));
    });
  });

  group('NotificationService.list (parsing tolérant)', () {
    test('corps non-liste → liste vide (aucun crash)', () async {
      expect(await NotificationService(_FakeApiClient(null)).list(), isEmpty);
      expect(
          await NotificationService(_FakeApiClient({'x': 1})).list(), isEmpty);
    });

    test('éléments non-Map ignorés, Map parsés', () async {
      final api = _FakeApiClient([
        'garbage',
        42,
        {'id': 'a', 'status': 'unread', 'type': 'system'},
      ]);
      final items = await NotificationService(api).list();
      expect(items.length, 1);
      expect(items.first.id, 'a');
      expect(items.first.isRead, isFalse);
    });
  });

  group('NotificationItem.fromJson (parsing data tolérant)', () {
    test('data absent → null (aucun crash)', () {
      final n = NotificationItem.fromJson({'id': 'x', 'type': 'system'});
      expect(n.data, isNull);
      expect(n.ref('bookingId'), isNull);
    });

    test('data mal formé (non-Map) → null (aucun crash)', () {
      final n = NotificationItem.fromJson({'id': 'x', 'data': 'oops'});
      expect(n.data, isNull);
    });

    test('data Map → parsé, ref() sûr', () {
      final n = NotificationItem.fromJson({
        'id': 'x',
        'type': 'booking',
        'data': {'bookingId': 'b-123', 'empty': ''},
      });
      expect(n.ref('bookingId'), 'b-123');
      expect(n.ref('empty'), isNull);
      expect(n.ref('absent'), isNull);
    });

    test('data avec types inattendus → ref() convertit sans crash', () {
      final n = NotificationItem.fromJson({
        'id': 'x',
        'type': 'booking',
        'data': {
          'bookingId': 123, // numérique
          'nested': {'k': 'v'}, // map imbriquée
          'flag': true,
          'nothing': null,
        },
      });
      expect(n.ref('bookingId'), '123');
      expect(n.ref('flag'), 'true');
      expect(n.ref('nothing'), isNull);
      // Route dérivée d'un bookingId numérique reste valide.
      expect(notificationRoute(n), '/bookings/123');
    });

    test('champs manquants (id/title/type/status/date) → aucun crash', () {
      final n = NotificationItem.fromJson(const {});
      expect(n.title, isNull);
      expect(n.type, isNull);
      expect(n.isRead, isFalse);
      expect(n.createdAt, isNull);
      expect(notificationRoute(n), isNull);
    });
  });

  group('notificationRoute', () {
    test('kyc → /kyc', () {
      expect(notificationRoute(_notif(type: 'kyc')), '/kyc');
    });

    test('booking avec bookingId → /bookings/:id', () {
      expect(
        notificationRoute(_notif(type: 'booking', data: {'bookingId': 'b1'})),
        '/bookings/b1',
      );
    });

    test('payment avec bookingId → /bookings/:id', () {
      expect(
        notificationRoute(_notif(type: 'payment', data: {'bookingId': 'b1'})),
        '/bookings/b1',
      );
    });

    test('payout → /wallet', () {
      expect(notificationRoute(_notif(type: 'payout', data: {'bookingId': 'b1'})),
          '/wallet');
    });

    test('system + messageId + bookingId → /messages/:bookingId', () {
      expect(
        notificationRoute(_notif(
            type: 'system', data: {'messageId': 'm1', 'bookingId': 'b1'})),
        '/messages/b1',
      );
    });

    test('system + ticketId → /support', () {
      expect(
        notificationRoute(_notif(type: 'system', data: {'ticketId': 't1'})),
        '/support',
      );
    });

    test('type inconnu / data insuffisant → null (aucun crash)', () {
      expect(notificationRoute(_notif(type: 'system')), isNull);
      expect(notificationRoute(_notif(type: 'booking')), isNull);
      expect(notificationRoute(_notif(type: 'unknown')), isNull);
      expect(notificationRoute(_notif()), isNull);
    });
  });
}
