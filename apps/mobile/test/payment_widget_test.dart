// Tests widget du bouton « Payer maintenant » (visibilité + anti double-tap).
// Faux service, session injectée, aucun réseau, aucun paiement réel.

import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:coligo_mobile/app/providers.dart';
import 'package:coligo_mobile/core/config/app_config.dart';
import 'package:coligo_mobile/core/network/api_client.dart';
import 'package:coligo_mobile/core/storage/secure_storage.dart';
import 'package:coligo_mobile/features/auth/auth_service.dart';
import 'package:coligo_mobile/features/auth/session_controller.dart';
import 'package:coligo_mobile/features/bookings/booking_detail_screen.dart';
import 'package:coligo_mobile/features/payments/payment_service.dart';
import 'package:coligo_mobile/shared/models/auth_user.dart';
import 'package:coligo_mobile/shared/models/booking.dart';

/// Session de test authentifiée avec un utilisateur donné (pas d'accès stockage).
class _SessionWithUser extends SessionController {
  _SessionWithUser(this.userId)
      : super(AuthService(
          client: ApiClient(
              config: AppConfig.resolve(), storage: SecureStorage()),
          storage: SecureStorage(),
        ));

  final String userId;

  @override
  Future<void> restore() async {
    state = SessionState(
      status: SessionStatus.authenticated,
      user: AuthUser(
          id: userId, firstName: 'T', lastName: 'U', email: 't@u.co'),
    );
  }
}

/// Faux service paiement : compte les appels à createCheckoutSession ; renvoie
/// `paid=true` (chemin « déjà payé » → pas d'ouverture d'URL réelle en test).
class _FakePaymentService extends PaymentService {
  _FakePaymentService()
      : super(ApiClient(config: AppConfig.resolve(), storage: SecureStorage()));

  int createCalls = 0;

  @override
  Future<CheckoutSession> createCheckoutSession(String bookingId) async {
    createCalls++;
    await Future<void>.delayed(const Duration(milliseconds: 40));
    return const CheckoutSession(paid: true);
  }
}

Booking _booking({
  required String senderId,
  required String status,
  String? paymentStatus,
}) =>
    Booking(
      id: 'b1',
      senderId: senderId,
      travelerId: 'traveler-1',
      status: status,
      paymentStatus: paymentStatus,
    );

Widget _wrap(List<Override> overrides) => ProviderScope(
      overrides: overrides,
      child: const MaterialApp(
        locale: Locale('fr'),
        supportedLocales: [Locale('fr'), Locale('en')],
        localizationsDelegates: [
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
        home: BookingDetailScreen(bookingId: 'b1'),
      ),
    );

void main() {
  void tall(WidgetTester tester) {
    tester.view.physicalSize = const Size(1200, 3200);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
  }

  List<Override> overridesFor(Booking booking, {required String currentUserId}) =>
      [
        sessionProvider.overrideWith((ref) => _SessionWithUser(currentUserId)),
        bookingDetailProvider('b1').overrideWith((ref) async => booking),
      ];

  Future<void> settle(WidgetTester tester) async {
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 50));
  }

  testWidgets('Bouton visible : expéditeur + accepted + non payé', (tester) async {
    tall(tester);
    await tester.pumpWidget(_wrap(overridesFor(
      _booking(senderId: 'me', status: 'accepted', paymentStatus: 'unpaid'),
      currentUserId: 'me',
    )));
    await settle(tester);
    expect(find.text('Payer maintenant'), findsOneWidget);
  });

  testWidgets('Bouton absent si booking non accepté (pending)', (tester) async {
    tall(tester);
    await tester.pumpWidget(_wrap(overridesFor(
      _booking(senderId: 'me', status: 'pending', paymentStatus: 'unpaid'),
      currentUserId: 'me',
    )));
    await settle(tester);
    expect(find.text('Payer maintenant'), findsNothing);
  });

  testWidgets('Bouton absent si déjà payé', (tester) async {
    tall(tester);
    await tester.pumpWidget(_wrap(overridesFor(
      _booking(senderId: 'me', status: 'accepted', paymentStatus: 'paid'),
      currentUserId: 'me',
    )));
    await settle(tester);
    expect(find.text('Payer maintenant'), findsNothing);
  });

  testWidgets('Bouton absent pour le voyageur (non expéditeur)', (tester) async {
    tall(tester);
    await tester.pumpWidget(_wrap(overridesFor(
      _booking(senderId: 'someone', status: 'accepted', paymentStatus: 'unpaid'),
      currentUserId: 'me',
    )));
    await settle(tester);
    expect(find.text('Payer maintenant'), findsNothing);
  });

  testWidgets('Double tap ne lance pas deux checkouts', (tester) async {
    tall(tester);
    final fake = _FakePaymentService();
    await tester.pumpWidget(_wrap([
      ...overridesFor(
        _booking(senderId: 'me', status: 'accepted', paymentStatus: 'unpaid'),
        currentUserId: 'me',
      ),
      paymentServiceProvider.overrideWithValue(fake),
    ]));
    await settle(tester);

    final btn = find.text('Payer maintenant');
    expect(btn, findsOneWidget);

    await tester.tap(btn);
    await tester.tap(btn); // second tap immédiat
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 80));

    expect(fake.createCalls, 1);
  });
}
