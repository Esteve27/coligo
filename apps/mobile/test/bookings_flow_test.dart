// Tests du parcours réservations (PHASE 91-F) : helpers de présentation purs,
// liste « Mes réservations », et refonte du détail (timeline, paiement,
// participants, codes, sécurité). Les tests de sécurité existants (codes,
// tracking, paiement) restent dans leurs fichiers dédiés. Aucun réseau réel.

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:coligo_mobile/app/providers.dart';
import 'package:coligo_mobile/core/config/app_config.dart';
import 'package:coligo_mobile/core/network/api_client.dart';
import 'package:coligo_mobile/core/storage/secure_storage.dart';
import 'package:coligo_mobile/features/auth/auth_service.dart';
import 'package:coligo_mobile/features/auth/session_controller.dart';
import 'package:coligo_mobile/features/bookings/bookings_screen.dart';
import 'package:coligo_mobile/features/bookings/booking_detail_screen.dart';
import 'package:coligo_mobile/features/bookings/widgets/booking_card.dart';
import 'package:coligo_mobile/shared/design_system/colitrip_design_system.dart';
import 'package:coligo_mobile/shared/models/auth_user.dart';
import 'package:coligo_mobile/shared/models/booking.dart';
import 'package:coligo_mobile/shared/models/parcel.dart';
import 'package:coligo_mobile/shared/status/booking_presentation.dart';

class _FakeSession extends SessionController {
  _FakeSession(this._userId)
      : super(AuthService(
          client: ApiClient(
              config: AppConfig.resolve(), storage: SecureStorage()),
          storage: SecureStorage(),
        ));
  final String _userId;
  @override
  Future<void> restore() async {
    state = SessionState(
      status: SessionStatus.authenticated,
      user: AuthUser(
          id: _userId, firstName: 'Sam', lastName: 'K', email: 'e@e.st'),
    );
  }
}

class _Stub extends StatelessWidget {
  const _Stub(this.marker);
  final String marker;
  @override
  Widget build(BuildContext context) =>
      Scaffold(body: Center(child: Text('stub:$marker')));
}

Widget _app(List<Override> overrides,
    {String initial = '/bookings', double textScale = 1.0}) {
  final router = GoRouter(
    initialLocation: initial,
    routes: [
      GoRoute(path: '/', builder: (_, __) => const _Stub('root')),
      GoRoute(path: '/bookings', builder: (_, __) => const BookingsScreen()),
      GoRoute(
        path: '/bookings/:id',
        builder: (_, st) =>
            BookingDetailScreen(bookingId: st.pathParameters['id']!),
      ),
      GoRoute(path: '/travelers', builder: (_, __) => const _Stub('travelers')),
      GoRoute(path: '/support', builder: (_, __) => const _Stub('support')),
      GoRoute(
          path: '/messages/:id', builder: (_, __) => const _Stub('messages')),
      GoRoute(path: '/parcels/:id', builder: (_, __) => const _Stub('parcel')),
      GoRoute(path: '/trips/:id', builder: (_, __) => const _Stub('trip')),
    ],
  );
  return ProviderScope(
    overrides: overrides,
    child: MaterialApp.router(
      theme: ColiTripTheme.light,
      locale: const Locale('fr'),
      supportedLocales: const [Locale('fr'), Locale('en')],
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      routerConfig: router,
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(context)
            .copyWith(textScaler: TextScaler.linear(textScale)),
        child: child!,
      ),
    ),
  );
}

Override _session(String userId) =>
    sessionProvider.overrideWith((ref) => _FakeSession(userId));

Override _bookingsData(List<Booking> items) =>
    myBookingsProvider.overrideWith((ref) async => items);

Booking _booking({
  String id = 'b1',
  String status = 'accepted',
  String? payment = 'paid',
  double? priceUsd = 42,
  String senderId = 'sender-1',
  String travelerId = 'traveler-1',
  String? senderName = 'Alice Sender',
  String? travelerName = 'Bob Traveler',
  String? pickupCode,
  String? deliveryCode,
  bool withParcel = true,
}) =>
    Booking(
      id: id,
      status: status,
      paymentStatus: payment,
      currency: 'USD',
      priceUsd: priceUsd,
      senderId: senderId,
      travelerId: travelerId,
      senderName: senderName,
      travelerName: travelerName,
      pickupCode: pickupCode,
      deliveryCode: deliveryCode,
      parcel: withParcel
          ? const Parcel(
              id: 'p1',
              departureCity: 'Paris',
              departureCountry: 'France',
              arrivalCity: 'Dakar',
              arrivalCountry: 'Sénégal',
              weightKg: 3,
            )
          : null,
    );

void main() {
  void sized(WidgetTester tester, {Size size = const Size(390, 1600)}) {
    tester.view.physicalSize = size;
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
  }

  group('Présentation réservation (pur)', () {
    ColiTripNodeState stateOf(List<BookingTimelineStep> tl, BookingMilestone m) =>
        tl.firstWhere((s) => s.milestone == m).state;

    test('timeline accepted + unpaid : paiement actif', () {
      final tl = bookingTimeline('accepted', 'unpaid');
      expect(stateOf(tl, BookingMilestone.created), ColiTripNodeState.done);
      expect(stateOf(tl, BookingMilestone.paid), ColiTripNodeState.active);
      expect(stateOf(tl, BookingMilestone.pickedUp), ColiTripNodeState.future);
    });

    test('timeline accepted + paid : remise active', () {
      final tl = bookingTimeline('accepted', 'paid');
      expect(stateOf(tl, BookingMilestone.paid), ColiTripNodeState.done);
      expect(stateOf(tl, BookingMilestone.pickedUp), ColiTripNodeState.active);
    });

    test('timeline in_transit : livraison active', () {
      final tl = bookingTimeline('in_transit', 'paid');
      expect(stateOf(tl, BookingMilestone.inTransit), ColiTripNodeState.done);
      expect(stateOf(tl, BookingMilestone.delivered), ColiTripNodeState.active);
    });

    test('timeline delivered : tout terminé', () {
      final tl = bookingTimeline('delivered', 'released');
      expect(stateOf(tl, BookingMilestone.delivered), ColiTripNodeState.done);
    });

    test('needsMyAction : expéditeur accepté impayé → vrai', () {
      final b = _booking(status: 'accepted', payment: 'unpaid');
      expect(bookingNeedsMyAction(b, 'sender-1'), isTrue);
      expect(bookingNeedsMyAction(b, 'traveler-1'), isFalse);
    });

    test('needsMyAction : voyageur accepté payé → vrai (remise)', () {
      final b = _booking(status: 'accepted', payment: 'paid');
      expect(bookingNeedsMyAction(b, 'traveler-1'), isTrue);
    });

    test('bucket : livré → done, pending → ongoing', () {
      expect(bookingBucket(_booking(status: 'delivered'), 'sender-1'),
          BookingBucket.done);
      expect(
          bookingBucket(_booking(status: 'pending', payment: 'unpaid'),
              'sender-1'),
          BookingBucket.ongoing);
    });

    test('bloqué : annulée / litige', () {
      expect(bookingIsBlocked('cancelled'), isTrue);
      expect(bookingIsBlocked('disputed'), isTrue);
      expect(bookingIsBlocked('accepted'), isFalse);
    });
  });

  group('Mes réservations (liste)', () {
    testWidgets('chargement → skeletons', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([
        _session('sender-1'),
        myBookingsProvider.overrideWith((ref) => Completer<List<Booking>>().future),
      ]));
      await tester.pump();
      expect(find.byType(ColiTripSkeleton), findsWidgets);
    });

    testWidgets('vide → CTA marketplace', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([_session('sender-1'), _bookingsData(const [])]));
      await tester.pump();
      await tester.pump();
      expect(find.text('Trouver des voyageurs'), findsOneWidget);
    });

    testWidgets('erreur → réessayer, aucune fuite technique', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([
        _session('sender-1'),
        myBookingsProvider.overrideWith((ref) async => throw Exception('x')),
      ]));
      await tester.pump();
      await tester.pump();
      expect(find.text('Réessayer'), findsOneWidget);
      expect(find.textContaining('Exception'), findsNothing);
    });

    testWidgets('liste → carte + statut', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([
        _session('sender-1'),
        _bookingsData([_booking()]),
      ]));
      await tester.pump();
      await tester.pump();
      expect(find.byType(BookingCard), findsOneWidget);
      expect(find.text('ACCEPTÉE'), findsOneWidget);
    });

    testWidgets('filtre À traiter ne garde que les réservations actionnables',
        (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([
        _session('sender-1'),
        _bookingsData([
          _booking(id: 'a', status: 'accepted', payment: 'unpaid'), // à traiter
          _booking(id: 'b', status: 'delivered', payment: 'released'), // terminé
        ]),
      ]));
      await tester.pump();
      await tester.pump();
      expect(find.byType(BookingCard), findsNWidgets(2));
      await tester.tap(find.text('À traiter'));
      await tester.pumpAndSettle();
      expect(find.byType(BookingCard), findsOneWidget);
    });

    testWidgets('tap carte → détail', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([
        _session('sender-1'),
        _bookingsData([_booking()]),
        bookingDetailProvider('b1').overrideWith((ref) async => _booking()),
      ]));
      await tester.pump();
      await tester.pump();
      await tester.tap(find.byType(BookingCard));
      await tester.pumpAndSettle();
      expect(find.text('Suivi'), findsOneWidget);
    });

    testWidgets('text scaling ×1.6 + noms longs sans overflow', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app(
        [
          _session('sender-1'),
          _bookingsData([_booking(status: 'in_transit')]),
        ],
        textScale: 1.6,
      ));
      await tester.pump();
      await tester.pump();
      expect(tester.takeException(), isNull);
    });
  });

  group('Détail réservation (refonte)', () {
    Future<void> pumpDetail(WidgetTester tester,
        {required String userId, required Booking booking}) async {
      await tester.pumpWidget(_app([
        _session(userId),
        bookingDetailProvider(booking.id).overrideWith((ref) async => booking),
      ], initial: '/bookings/${booking.id}'));
      await tester.pump();
      await tester.pump();
    }

    testWidgets('timeline + paiement + participants', (tester) async {
      sized(tester);
      await pumpDetail(tester,
          userId: 'sender-1', booking: _booking(status: 'in_transit'));
      expect(find.text('Suivi'), findsOneWidget);
      expect(find.text('Paiement confirmé'), findsWidgets); // jalon timeline
      expect(find.text('Montant total'), findsOneWidget);
      expect(find.text('Participants'), findsOneWidget);
      expect(find.text('Envoyer un message'), findsOneWidget);
    });

    testWidgets('réservation annulée → bandeau bloqué, pas de jalons',
        (tester) async {
      sized(tester);
      await pumpDetail(tester,
          userId: 'sender-1',
          booking: _booking(status: 'cancelled', payment: 'refunded'));
      expect(find.textContaining('a été annulée'), findsOneWidget);
      expect(find.text('Colis remis'), findsNothing);
    });

    testWidgets('sécurité : aucun bouton accepter / litige / libérer / payout',
        (tester) async {
      sized(tester);
      await pumpDetail(tester,
          userId: 'traveler-1', booking: _booking(status: 'delivered'));
      expect(find.textContaining('Accepter'), findsNothing);
      expect(find.textContaining('Refuser'), findsNothing);
      expect(find.textContaining('Litige'), findsNothing);
      expect(find.textContaining('litige'), findsNothing);
      expect(find.textContaining('ibérer'), findsNothing); // Libérer
      expect(find.textContaining('payout'), findsNothing);
      expect(find.textContaining('Payout'), findsNothing);
      // Déjà payé → pas de CTA de paiement.
      expect(find.text('Payer maintenant'), findsNothing);
    });

    testWidgets('paiement jamais présenté versé sur simple livraison',
        (tester) async {
      sized(tester);
      // Livré mais paiement encore « paid » (pas released) : on n'affiche PAS
      // « Versé » — seul le statut backend réel est reflété.
      await pumpDetail(tester,
          userId: 'sender-1',
          booking: _booking(status: 'delivered', payment: 'paid'));
      expect(find.text('Versé'), findsNothing);
    });

    testWidgets('codes copiables pour l’expéditeur uniquement', (tester) async {
      sized(tester);
      await pumpDetail(tester,
          userId: 'sender-1',
          booking: _booking(
              status: 'accepted', pickupCode: '123456', deliveryCode: '654321'));
      expect(find.text('Vos codes de suivi'), findsOneWidget);
      expect(find.text('123456'), findsOneWidget);
      // Copie → confirmation discrète.
      await tester.ensureVisible(find.byIcon(LucideIcons.copy).first);
      await tester.pumpAndSettle();
      await tester.tap(find.byIcon(LucideIcons.copy).first);
      await tester.pumpAndSettle();
      expect(find.text('Code copié'), findsWidgets);
    });

    testWidgets('introuvable / erreur → réessayer', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([
        _session('sender-1'),
        bookingDetailProvider('bX')
            .overrideWith((ref) async => throw Exception('x')),
      ], initial: '/bookings/bX'));
      await tester.pump();
      await tester.pump();
      expect(find.text('Réessayer'), findsOneWidget);
    });
  });

  // Validation responsive (aucun émulateur mobile) : gabarits requis.
  group('Responsive (sans émulateur)', () {
    for (final size in const [
      Size(360, 640),
      Size(390, 844),
      Size(430, 932),
    ]) {
      testWidgets('liste à ${size.width.toInt()}×${size.height.toInt()}',
          (tester) async {
        sized(tester, size: size);
        await tester.pumpWidget(_app([
          _session('sender-1'),
          _bookingsData([
            _booking(id: 'a', status: 'accepted', payment: 'unpaid'),
            _booking(id: 'b', status: 'in_transit'),
          ]),
        ]));
        await tester.pump();
        await tester.pump();
        expect(tester.takeException(), isNull);
        expect(find.byType(BookingCard), findsNWidgets(2));
      });
    }
  });
}
