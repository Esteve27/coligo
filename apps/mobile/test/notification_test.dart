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
  _FakeApiClient(this._response)
      : super(config: AppConfig.resolve(), storage: SecureStorage());

  final Object? _response;
  final List<String> calls = [];

  @override
  Future<dynamic> get(String path, {Map<String, dynamic>? query}) async {
    calls.add('GET $path');
    return _response;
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
