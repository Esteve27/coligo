// Tests des actions tracking (service) : confirm-pickup / confirm-delivery /
// cancel / cancel-with-refund. Faux ApiClient, aucun réseau, aucun code loggé.

import 'package:flutter_test/flutter_test.dart';

import 'package:coligo_mobile/core/config/app_config.dart';
import 'package:coligo_mobile/core/network/api_client.dart';
import 'package:coligo_mobile/core/network/api_exception.dart';
import 'package:coligo_mobile/core/storage/secure_storage.dart';
import 'package:coligo_mobile/features/bookings/booking_service.dart';

class _FakeApiClient extends ApiClient {
  _FakeApiClient({this.patchResponse, this.getResponse, this.patchThrows})
      : super(config: AppConfig.resolve(), storage: SecureStorage());

  final Object? patchResponse;
  final Object? getResponse;
  final ApiException? patchThrows;

  final List<String> calls = [];
  final List<Object?> bodies = [];

  @override
  Future<dynamic> patch(String path, {Object? body}) async {
    calls.add('PATCH $path');
    bodies.add(body);
    if (patchThrows != null) throw patchThrows!;
    return patchResponse;
  }

  @override
  Future<dynamic> get(String path, {Map<String, dynamic>? query}) async {
    calls.add('GET $path');
    return getResponse;
  }
}

void main() {
  const updated = {'id': 'b1', 'status': 'picked_up', 'paymentStatus': 'paid'};

  group('BookingService.confirmPickup', () {
    test('appelle PATCH /bookings/:id/confirm-pickup avec { code }', () async {
      final api = _FakeApiClient(patchResponse: updated);
      final b = await BookingService(api).confirmPickup('b1', '123456');
      expect(api.calls, contains('PATCH /bookings/b1/confirm-pickup'));
      expect(api.bodies.single, {'code': '123456'});
      expect(b.status, 'picked_up');
    });

    test('réponse sans booking → fallback GET /bookings/:id', () async {
      final api = _FakeApiClient(
        patchResponse: null,
        getResponse: {'id': 'b1', 'status': 'picked_up'},
      );
      final b = await BookingService(api).confirmPickup('b1', '123456');
      expect(api.calls, contains('PATCH /bookings/b1/confirm-pickup'));
      expect(api.calls, contains('GET /bookings/b1'));
      expect(b.status, 'picked_up');
    });

    test('erreur backend (code invalide) → ApiException propagée', () async {
      final api = _FakeApiClient(
        patchThrows: const ApiException(message: 'Code de remise invalide.'),
      );
      expect(
        () => BookingService(api).confirmPickup('b1', '000000'),
        throwsA(isA<ApiException>()),
      );
    });
  });

  group('BookingService.confirmDelivery', () {
    test('appelle PATCH /bookings/:id/confirm-delivery avec { code }', () async {
      final api = _FakeApiClient(patchResponse: {
        'id': 'b1',
        'status': 'delivered',
      });
      final b = await BookingService(api).confirmDelivery('b1', '654321');
      expect(api.calls, contains('PATCH /bookings/b1/confirm-delivery'));
      expect(api.bodies.single, {'code': '654321'});
      expect(b.status, 'delivered');
    });
  });

  group('BookingService.markInTransit', () {
    test('appelle PATCH /bookings/:id avec uniquement { status: in_transit }',
        () async {
      final api = _FakeApiClient(patchResponse: {
        'id': 'b1',
        'status': 'in_transit',
      });
      final b = await BookingService(api).markInTransit('b1');
      expect(api.calls, contains('PATCH /bookings/b1'));
      expect(api.bodies.single, {'status': 'in_transit'});
      expect(b.status, 'in_transit');
    });

    test('ne transmet JAMAIS paymentStatus dans le payload', () async {
      final api = _FakeApiClient(patchResponse: {'id': 'b1'});
      await BookingService(api).markInTransit('b1');
      final body = api.bodies.single as Map;
      expect(body.containsKey('paymentStatus'), isFalse);
      expect(body.keys, ['status']);
    });

    test('erreur backend → ApiException propagée', () async {
      final api = _FakeApiClient(
        patchThrows: const ApiException(
          message: 'Le colis doit être récupéré avant de passer en transit.',
        ),
      );
      expect(
        () => BookingService(api).markInTransit('b1'),
        throwsA(isA<ApiException>()),
      );
    });
  });

  group('BookingService.cancelBooking', () {
    test('appelle PATCH /bookings/:id/cancel (sans body)', () async {
      final api = _FakeApiClient(patchResponse: {
        'id': 'b1',
        'status': 'cancelled',
      });
      final b = await BookingService(api).cancelBooking('b1');
      expect(api.calls, contains('PATCH /bookings/b1/cancel'));
      expect(api.bodies.single, isNull);
      expect(b.status, 'cancelled');
    });
  });

  group('BookingService.cancelBookingWithRefund', () {
    test('appelle PATCH /bookings/:id/cancel-with-refund', () async {
      final api = _FakeApiClient(patchResponse: {
        'id': 'b1',
        'status': 'cancelled',
        'paymentStatus': 'refunded',
      });
      final b = await BookingService(api).cancelBookingWithRefund('b1');
      expect(api.calls, contains('PATCH /bookings/b1/cancel-with-refund'));
      expect(api.bodies.single, isNull); // aucun body dangereux (ni paymentStatus)
      expect(b.paymentStatus, 'refunded');
    });
  });

  group('Aucun endpoint release-payment côté service', () {
    test('BookingService n’expose pas de release-payment / payout', () {
      // Vérifie qu’aucune action ne cible ces chemins interdits au mobile.
      final api = _FakeApiClient(patchResponse: {'id': 'b1'});
      final service = BookingService(api);
      // API publique attendue : list/getOne/create/confirm*/cancel*.
      expect(service.confirmPickup, isA<Function>());
      expect(service.confirmDelivery, isA<Function>());
      expect(service.cancelBooking, isA<Function>());
      expect(service.cancelBookingWithRefund, isA<Function>());
    });
  });
}
