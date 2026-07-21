// Tests du service paiement mobile (Stripe Checkout hébergé) et du parseur de
// deep link — faux ApiClient, aucun réseau, aucun paiement réel, aucune clé.

import 'package:flutter_test/flutter_test.dart';

import 'package:coligo_mobile/core/config/app_config.dart';
import 'package:coligo_mobile/core/network/api_client.dart';
import 'package:coligo_mobile/core/storage/secure_storage.dart';
import 'package:coligo_mobile/features/payments/payment_service.dart';

class _RecordingApiClient extends ApiClient {
  _RecordingApiClient(this._response)
      : super(config: AppConfig.resolve(), storage: SecureStorage());

  final Map<String, dynamic> _response;
  final List<String> calls = [];
  Object? lastBody;

  @override
  Future<dynamic> post(String path, {Object? body}) async {
    calls.add('POST $path');
    lastBody = body;
    return _response;
  }
}

void main() {
  group('PaymentService.createCheckoutSession', () {
    test('poste /payments/create-checkout-session avec platform mobile', () async {
      final api = _RecordingApiClient({
        'paid': false,
        'checkout': {'sessionId': 'cs_test_1', 'url': 'https://checkout.stripe/x'},
      });
      final res = await PaymentService(api).createCheckoutSession('booking-1');

      expect(api.calls, contains('POST /payments/create-checkout-session'));
      final body = api.lastBody! as Map<String, dynamic>;
      expect(body['bookingId'], 'booking-1');
      expect(body['platform'], 'mobile');
      expect(res.url, 'https://checkout.stripe/x');
      expect(res.sessionId, 'cs_test_1');
      expect(res.paid, isFalse);
    });

    test('réservation déjà payée : paid=true, aucune URL', () async {
      final api = _RecordingApiClient({'paid': true, 'checkout': null});
      final res = await PaymentService(api).createCheckoutSession('booking-1');
      expect(res.paid, isTrue);
      expect(res.url, isNull);
    });

    test('checkout absent/invalide : URL nulle (géré sans crash)', () async {
      final api = _RecordingApiClient({'paid': false});
      final res = await PaymentService(api).createCheckoutSession('booking-1');
      expect(res.url, isNull);
      expect(res.paid, isFalse);
    });
  });

  group('PaymentService.confirmCheckoutSession', () {
    test('poste /payments/confirm-checkout-session avec { sessionId }', () async {
      final api = _RecordingApiClient({
        'paid': true,
        'bookingId': 'booking-1',
        'message': 'ok',
      });
      final res = await PaymentService(api).confirmCheckoutSession('cs_test_1');

      expect(api.calls, contains('POST /payments/confirm-checkout-session'));
      final body = api.lastBody! as Map<String, dynamic>;
      expect(body['sessionId'], 'cs_test_1');
      expect(res.paid, isTrue);
      expect(res.bookingId, 'booking-1');
    });
  });

  group('PaymentDeepLink.parse', () {
    test('success avec session_id → success + sessionId', () {
      final link = PaymentDeepLink.parse(
          Uri.parse('coligo://payment/success?session_id=cs_test_1'));
      expect(link.kind, PaymentDeepLinkKind.success);
      expect(link.sessionId, 'cs_test_1');
    });

    test('success sans session_id → invalid (aucun crash)', () {
      final link =
          PaymentDeepLink.parse(Uri.parse('coligo://payment/success'));
      expect(link.kind, PaymentDeepLinkKind.invalid);
    });

    test('cancel → cancel', () {
      final link =
          PaymentDeepLink.parse(Uri.parse('coligo://payment/cancel'));
      expect(link.kind, PaymentDeepLinkKind.cancel);
    });

    test('lien étranger → none', () {
      expect(PaymentDeepLink.parse(Uri.parse('https://example.com/x')).kind,
          PaymentDeepLinkKind.none);
      expect(PaymentDeepLink.parse(Uri.parse('coligo://autre')).kind,
          PaymentDeepLinkKind.none);
    });
  });
}
