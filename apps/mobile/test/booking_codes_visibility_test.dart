// QA 86-C : les codes de suivi (pickup/delivery) ne sont visibles que pour
// l'EXPÉDITEUR dans le détail réservation. Le voyageur ne les voit pas (il les
// saisit). Provider de détail et session injectés, aucun réseau.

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
import 'package:coligo_mobile/shared/models/auth_user.dart';
import 'package:coligo_mobile/shared/models/booking.dart';

class _FakeSession extends SessionController {
  _FakeSession(this._userId)
      : super(AuthService(
          client:
              ApiClient(config: AppConfig.resolve(), storage: SecureStorage()),
          storage: SecureStorage(),
        )) {
    state = SessionState(
      status: SessionStatus.authenticated,
      user: AuthUser(
          id: _userId, firstName: 'T', lastName: 'U', email: 't@e.st'),
    );
  }
  final String _userId;

  @override
  Future<void> restore() async {}
}

Booking _bookingWithCodes() => Booking.fromJson({
      'id': 'b1',
      'status': 'accepted',
      'paymentStatus': 'paid',
      'senderId': 'sender-1',
      'travelerId': 'traveler-1',
      'pickupCode': '123456',
      'deliveryCode': '654321',
    });

Widget _wrap({required String userId, required Booking booking}) => ProviderScope(
      overrides: [
        sessionProvider.overrideWith((ref) => _FakeSession(userId)),
        bookingDetailProvider(booking.id).overrideWith((ref) => booking),
      ],
      child: MaterialApp(
        locale: const Locale('fr'),
        supportedLocales: const [Locale('fr'), Locale('en')],
        localizationsDelegates: const [
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
        home: BookingDetailScreen(bookingId: booking.id),
      ),
    );

void main() {
  void tall(WidgetTester tester) {
    tester.view.physicalSize = const Size(1200, 3200);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
  }

  testWidgets('Expéditeur voit la section codes de suivi', (tester) async {
    tall(tester);
    await tester.pumpWidget(_wrap(userId: 'sender-1', booking: _bookingWithCodes()));
    await tester.pumpAndSettle();

    expect(find.text('Vos codes de suivi'), findsOneWidget);
    expect(find.text('123456'), findsOneWidget);
    expect(find.text('654321'), findsOneWidget);
  });

  testWidgets('Voyageur ne voit PAS les codes de suivi', (tester) async {
    tall(tester);
    await tester
        .pumpWidget(_wrap(userId: 'traveler-1', booking: _bookingWithCodes()));
    await tester.pumpAndSettle();

    expect(find.text('Vos codes de suivi'), findsNothing);
    expect(find.text('123456'), findsNothing);
    expect(find.text('654321'), findsNothing);
  });
}
