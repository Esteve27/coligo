// Tests widget des actions tracking (détail réservation) : visibilité selon
// rôle/statut, saisie OTP, refresh, anti double-tap, erreurs, null-safety.
// Service et session injectés, aucun réseau.

import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:coligo_mobile/app/providers.dart';
import 'package:coligo_mobile/core/config/app_config.dart';
import 'package:coligo_mobile/core/network/api_client.dart';
import 'package:coligo_mobile/core/network/api_exception.dart';
import 'package:coligo_mobile/core/storage/secure_storage.dart';
import 'package:coligo_mobile/features/auth/auth_service.dart';
import 'package:coligo_mobile/features/auth/session_controller.dart';
import 'package:coligo_mobile/features/bookings/booking_service.dart';
import 'package:coligo_mobile/features/bookings/widgets/tracking_actions.dart';
import 'package:coligo_mobile/shared/models/auth_user.dart';
import 'package:coligo_mobile/shared/models/booking.dart';

/// Session injectée avec un utilisateur donné (restore no-op).
class _FakeSession extends SessionController {
  _FakeSession(this._userId)
      : super(AuthService(
          client: ApiClient(config: AppConfig.resolve(), storage: SecureStorage()),
          storage: SecureStorage(),
        )) {
    state = SessionState(
      status: SessionStatus.authenticated,
      user: AuthUser(
        id: _userId,
        firstName: 'Test',
        lastName: 'User',
        email: 't@e.st',
      ),
    );
  }
  final String _userId;

  @override
  Future<void> restore() async {}
}

/// Service factice : enregistre les appels, renvoie une réservation mise à jour.
class _FakeBookingService extends BookingService {
  _FakeBookingService({this.throwOnAction})
      : super(ApiClient(config: AppConfig.resolve(), storage: SecureStorage()));

  final ApiException? throwOnAction;
  final List<String> calls = [];

  @override
  Future<Booking> confirmPickup(String id, String code) async {
    calls.add('confirmPickup:$id');
    if (throwOnAction != null) throw throwOnAction!;
    return Booking.fromJson({'id': id, 'status': 'picked_up'});
  }

  @override
  Future<Booking> confirmDelivery(String id, String code) async {
    calls.add('confirmDelivery:$id');
    if (throwOnAction != null) throw throwOnAction!;
    return Booking.fromJson({'id': id, 'status': 'delivered'});
  }

  @override
  Future<Booking> markInTransit(String id) async {
    calls.add('markInTransit:$id');
    if (throwOnAction != null) throw throwOnAction!;
    return Booking.fromJson({'id': id, 'status': 'in_transit'});
  }

  @override
  Future<Booking> cancelBooking(String id) async {
    calls.add('cancelBooking:$id');
    return Booking.fromJson({'id': id, 'status': 'cancelled'});
  }

  @override
  Future<Booking> cancelBookingWithRefund(String id) async {
    calls.add('cancelBookingWithRefund:$id');
    return Booking.fromJson({'id': id, 'status': 'cancelled'});
  }
}

Booking _booking({
  String status = 'accepted',
  String payment = 'paid',
  String senderId = 'sender-1',
  String travelerId = 'traveler-1',
}) =>
    Booking.fromJson({
      'id': 'b1',
      'status': status,
      'paymentStatus': payment,
      'senderId': senderId,
      'travelerId': travelerId,
    });

Widget _wrap({
  required String userId,
  required Booking booking,
  _FakeBookingService? service,
}) =>
    ProviderScope(
      overrides: [
        sessionProvider.overrideWith((ref) => _FakeSession(userId)),
        if (service != null)
          bookingServiceProvider.overrideWithValue(service),
      ],
      child: MaterialApp(
        locale: const Locale('fr'),
        supportedLocales: const [Locale('fr'), Locale('en')],
        localizationsDelegates: const [
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
        home: Scaffold(body: TrackingActions(booking: booking)),
      ),
    );

void main() {
  testWidgets('Voyageur + accepted + payé → bouton confirmer prise en charge',
      (tester) async {
    await tester.pumpWidget(_wrap(
      userId: 'traveler-1',
      booking: _booking(status: 'accepted', payment: 'paid'),
    ));
    await tester.pump();
    expect(find.text('Confirmer la prise en charge'), findsOneWidget);
    expect(find.text('Confirmer la livraison'), findsNothing);
  });

  testWidgets('Voyageur + in_transit → bouton confirmer livraison',
      (tester) async {
    await tester.pumpWidget(_wrap(
      userId: 'traveler-1',
      booking: _booking(status: 'in_transit', payment: 'paid'),
    ));
    await tester.pump();
    expect(find.text('Confirmer la livraison'), findsOneWidget);
    expect(find.text('Confirmer la prise en charge'), findsNothing);
  });

  testWidgets('Voyageur + picked_up + payé → bouton déclarer en transit',
      (tester) async {
    await tester.pumpWidget(_wrap(
      userId: 'traveler-1',
      booking: _booking(status: 'picked_up', payment: 'paid'),
    ));
    await tester.pump();
    expect(find.text('Déclarer en transit'), findsOneWidget);
    expect(find.text('Confirmer la prise en charge'), findsNothing);
    expect(find.text('Confirmer la livraison'), findsNothing);
  });

  testWidgets('Bouton in_transit absent pour l’expéditeur', (tester) async {
    await tester.pumpWidget(_wrap(
      userId: 'sender-1',
      booking: _booking(status: 'picked_up', payment: 'paid'),
    ));
    await tester.pump();
    expect(find.text('Déclarer en transit'), findsNothing);
  });

  testWidgets('Bouton in_transit absent si non payé', (tester) async {
    await tester.pumpWidget(_wrap(
      userId: 'traveler-1',
      booking: _booking(status: 'picked_up', payment: 'pending'),
    ));
    await tester.pump();
    expect(find.text('Déclarer en transit'), findsNothing);
  });

  testWidgets('Bouton in_transit absent si statut ≠ picked_up', (tester) async {
    await tester.pumpWidget(_wrap(
      userId: 'traveler-1',
      booking: _booking(status: 'accepted', payment: 'paid'),
    ));
    await tester.pump();
    expect(find.text('Déclarer en transit'), findsNothing);
  });

  testWidgets('Déclarer en transit → un seul appel + refresh (anti double-tap)',
      (tester) async {
    final service = _FakeBookingService();
    await tester.pumpWidget(_wrap(
      userId: 'traveler-1',
      booking: _booking(status: 'picked_up', payment: 'paid'),
      service: service,
    ));
    await tester.pump();

    await tester.tap(find.text('Déclarer en transit'));
    await tester.pumpAndSettle();
    // Dialogue de confirmation → Confirmer.
    await tester.tap(find.widgetWithText(FilledButton, 'Confirmer'));
    await tester.pumpAndSettle();

    expect(service.calls, ['markInTransit:b1']);
    expect(find.text('Colis marqué en transit.'), findsOneWidget);
  });

  testWidgets('Déclarer en transit : erreur backend → message clair',
      (tester) async {
    final service = _FakeBookingService(
      throwOnAction: const ApiException(
        message: 'Le colis doit être récupéré avant de passer en transit.',
      ),
    );
    await tester.pumpWidget(_wrap(
      userId: 'traveler-1',
      booking: _booking(status: 'picked_up', payment: 'paid'),
      service: service,
    ));
    await tester.pump();

    await tester.tap(find.text('Déclarer en transit'));
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(FilledButton, 'Confirmer'));
    await tester.pumpAndSettle();

    expect(
      find.text('Le colis doit être récupéré avant de passer en transit.'),
      findsOneWidget,
    );
  });

  testWidgets('Non payé → pas de bouton confirmer prise en charge',
      (tester) async {
    await tester.pumpWidget(_wrap(
      userId: 'traveler-1',
      booking: _booking(status: 'accepted', payment: 'pending'),
    ));
    await tester.pump();
    expect(find.text('Confirmer la prise en charge'), findsNothing);
  });

  testWidgets('Expéditeur ne voit pas les boutons voyageur', (tester) async {
    await tester.pumpWidget(_wrap(
      userId: 'sender-1',
      booking: _booking(status: 'accepted', payment: 'paid'),
    ));
    await tester.pump();
    expect(find.text('Confirmer la prise en charge'), findsNothing);
    expect(find.text('Confirmer la livraison'), findsNothing);
  });

  testWidgets('Aucun bouton release-payment / payout nulle part',
      (tester) async {
    await tester.pumpWidget(_wrap(
      userId: 'traveler-1',
      booking: _booking(status: 'delivered', payment: 'paid'),
    ));
    await tester.pump();
    expect(find.textContaining('ibérer'), findsNothing); // "Libérer"
    expect(find.textContaining('payout'), findsNothing);
    expect(find.textContaining('Payout'), findsNothing);
  });

  testWidgets('Annulation simple si non payé (participant)', (tester) async {
    await tester.pumpWidget(_wrap(
      userId: 'sender-1',
      booking: _booking(status: 'pending', payment: 'pending'),
    ));
    await tester.pump();
    expect(find.text('Annuler la réservation'), findsOneWidget);
    expect(find.text('Annuler et se faire rembourser'), findsNothing);
  });

  testWidgets('Annulation avec remboursement si payé', (tester) async {
    await tester.pumpWidget(_wrap(
      userId: 'sender-1',
      booking: _booking(status: 'accepted', payment: 'paid'),
    ));
    await tester.pump();
    expect(find.text('Annuler et se faire rembourser'), findsOneWidget);
    expect(find.text('Annuler la réservation'), findsNothing);
  });

  testWidgets('OTP : confirmer désactivé tant que le code n’a pas 6 chiffres',
      (tester) async {
    final service = _FakeBookingService();
    await tester.pumpWidget(_wrap(
      userId: 'traveler-1',
      booking: _booking(status: 'accepted', payment: 'paid'),
      service: service,
    ));
    await tester.pump();

    await tester.tap(find.text('Confirmer la prise en charge'));
    await tester.pumpAndSettle();

    // Dialogue ouvert. Bouton "Confirmer" présent mais désactivé (code vide).
    final confirmBtn = find.widgetWithText(FilledButton, 'Confirmer');
    expect(confirmBtn, findsOneWidget);
    expect(tester.widget<FilledButton>(confirmBtn).onPressed, isNull);

    // Code trop court (3 chiffres) → toujours désactivé, aucun appel.
    await tester.enterText(find.byType(TextField), '123');
    await tester.pump();
    expect(tester.widget<FilledButton>(confirmBtn).onPressed, isNull);
    await tester.tap(confirmBtn);
    await tester.pump();
    expect(service.calls, isEmpty);
  });

  testWidgets('OTP valide (6 chiffres) → appelle confirmPickup une seule fois',
      (tester) async {
    final service = _FakeBookingService();
    await tester.pumpWidget(_wrap(
      userId: 'traveler-1',
      booking: _booking(status: 'accepted', payment: 'paid'),
      service: service,
    ));
    await tester.pump();

    await tester.tap(find.text('Confirmer la prise en charge'));
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextField), '123456');
    await tester.pump();

    final confirmBtn = find.widgetWithText(FilledButton, 'Confirmer');
    expect(tester.widget<FilledButton>(confirmBtn).onPressed, isNotNull);
    await tester.tap(confirmBtn);
    await tester.pumpAndSettle();

    expect(service.calls, ['confirmPickup:b1']);
    expect(find.text('Prise en charge confirmée.'), findsOneWidget);
  });

  testWidgets('Erreur backend code invalide → message clair, pas de crash',
      (tester) async {
    final service = _FakeBookingService(
      throwOnAction: const ApiException(message: 'Code de remise invalide.'),
    );
    await tester.pumpWidget(_wrap(
      userId: 'traveler-1',
      booking: _booking(status: 'accepted', payment: 'paid'),
      service: service,
    ));
    await tester.pump();

    await tester.tap(find.text('Confirmer la prise en charge'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), '000000');
    await tester.pump();
    await tester.tap(find.widgetWithText(FilledButton, 'Confirmer'));
    await tester.pumpAndSettle();

    expect(find.text('Code de remise invalide.'), findsOneWidget);
  });

  testWidgets('Aucun crash / aucune action si codes absents et statut neutre',
      (tester) async {
    await tester.pumpWidget(_wrap(
      userId: 'other-user',
      booking: _booking(
        status: 'pending',
        payment: 'unpaid',
        senderId: 'sender-1',
        travelerId: 'traveler-1',
      ),
    ));
    await tester.pump();
    // Utilisateur non participant → widget vide, aucune action.
    expect(find.byType(FilledButton), findsNothing);
    expect(find.byType(OutlinedButton), findsNothing);
  });

  // --- QA 86-C : états terminaux, OTP durci, double-tap, delivery ---

  for (final terminal in ['delivered', 'cancelled', 'disputed']) {
    testWidgets('Aucune action tracking en $terminal (voyageur)',
        (tester) async {
      await tester.pumpWidget(_wrap(
        userId: 'traveler-1',
        booking: _booking(status: terminal, payment: 'paid'),
      ));
      await tester.pump();
      expect(find.byType(FilledButton), findsNothing);
      expect(find.byType(OutlinedButton), findsNothing);
    });

    testWidgets('Aucune annulation en $terminal (expéditeur)', (tester) async {
      await tester.pumpWidget(_wrap(
        userId: 'sender-1',
        booking: _booking(status: terminal, payment: 'paid'),
      ));
      await tester.pump();
      expect(find.text('Annuler la réservation'), findsNothing);
      expect(find.text('Annuler et se faire rembourser'), findsNothing);
    });
  }

  testWidgets('OTP : code non numérique → confirmer désactivé', (tester) async {
    final service = _FakeBookingService();
    await tester.pumpWidget(_wrap(
      userId: 'traveler-1',
      booking: _booking(status: 'accepted', payment: 'paid'),
      service: service,
    ));
    await tester.pump();
    await tester.tap(find.text('Confirmer la prise en charge'));
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextField), 'abcdef');
    await tester.pump();
    final confirmBtn = find.widgetWithText(FilledButton, 'Confirmer');
    expect(tester.widget<FilledButton>(confirmBtn).onPressed, isNull);
    await tester.tap(confirmBtn);
    await tester.pump();
    expect(service.calls, isEmpty);
  });

  testWidgets('OTP : le champ est borné à 6 chiffres (maxLength)',
      (tester) async {
    await tester.pumpWidget(_wrap(
      userId: 'traveler-1',
      booking: _booking(status: 'accepted', payment: 'paid'),
      service: _FakeBookingService(),
    ));
    await tester.pump();
    await tester.tap(find.text('Confirmer la prise en charge'));
    await tester.pumpAndSettle();

    final field = tester.widget<TextField>(find.byType(TextField));
    expect(field.maxLength, 6);
    expect(field.inputFormatters, isNotNull);
    expect(field.inputFormatters!.isNotEmpty, isTrue);
    expect(field.keyboardType, TextInputType.number);
  });

  testWidgets('Double tap OTP confirmer → un seul confirmPickup', (tester) async {
    final service = _FakeBookingService();
    await tester.pumpWidget(_wrap(
      userId: 'traveler-1',
      booking: _booking(status: 'accepted', payment: 'paid'),
      service: service,
    ));
    await tester.pump();
    await tester.tap(find.text('Confirmer la prise en charge'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), '123456');
    await tester.pump();

    final confirmBtn = find.widgetWithText(FilledButton, 'Confirmer');
    await tester.tap(confirmBtn);
    await tester.tap(confirmBtn, warnIfMissed: false); // 2e tap immédiat
    await tester.pumpAndSettle();

    expect(service.calls, ['confirmPickup:b1']);
  });

  testWidgets('Confirm delivery (in_transit) → un seul confirmDelivery',
      (tester) async {
    final service = _FakeBookingService();
    await tester.pumpWidget(_wrap(
      userId: 'traveler-1',
      booking: _booking(status: 'in_transit', payment: 'paid'),
      service: service,
    ));
    await tester.pump();
    await tester.tap(find.text('Confirmer la livraison'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), '654321');
    await tester.pump();
    await tester.tap(find.widgetWithText(FilledButton, 'Confirmer'));
    await tester.pumpAndSettle();

    expect(service.calls, ['confirmDelivery:b1']);
    expect(find.text('Livraison confirmée.'), findsOneWidget);
  });

  testWidgets('Double tap « Déclarer en transit » (confirm) → un seul appel',
      (tester) async {
    final service = _FakeBookingService();
    await tester.pumpWidget(_wrap(
      userId: 'traveler-1',
      booking: _booking(status: 'picked_up', payment: 'paid'),
      service: service,
    ));
    await tester.pump();
    await tester.tap(find.text('Déclarer en transit'));
    await tester.pumpAndSettle();

    final confirmBtn = find.widgetWithText(FilledButton, 'Confirmer');
    await tester.tap(confirmBtn);
    await tester.tap(confirmBtn, warnIfMissed: false);
    await tester.pumpAndSettle();

    expect(service.calls, ['markInTransit:b1']);
  });

  testWidgets('Double tap annulation (confirm) → un seul appel', (tester) async {
    final service = _FakeBookingService();
    await tester.pumpWidget(_wrap(
      userId: 'sender-1',
      booking: _booking(status: 'pending', payment: 'pending'),
      service: service,
    ));
    await tester.pump();
    await tester.tap(find.text('Annuler la réservation'));
    await tester.pumpAndSettle();

    final confirmBtn = find.widgetWithText(FilledButton, 'Confirmer');
    await tester.tap(confirmBtn);
    await tester.tap(confirmBtn, warnIfMissed: false);
    await tester.pumpAndSettle();

    expect(service.calls, ['cancelBooking:b1']);
  });
}
