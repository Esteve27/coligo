// Tests de l'accueil ColiTrip (PHASE 91-C).
//
// Couvre : le résolveur pur d'activité (priorité), puis l'écran intégré via
// des providers surchargés (aucun réseau) et un GoRouter de test — starter
// state, activité (paiement / transit / trajet), rappel KYC conditionnel,
// bottom sheet « Publier », navigations, erreur partielle, text scaling ×1.6,
// disparition des anciens blocs (toggle de rôle, hero dégradé) et Semantics.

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
import 'package:coligo_mobile/features/home/home_activity.dart';
import 'package:coligo_mobile/features/home/home_screen.dart';
import 'package:coligo_mobile/features/messages/message_providers.dart';
import 'package:coligo_mobile/features/notifications/notification_providers.dart';
import 'package:coligo_mobile/shared/design_system/colitrip_design_system.dart';
import 'package:coligo_mobile/shared/models/auth_user.dart';
import 'package:coligo_mobile/shared/models/booking.dart';
import 'package:coligo_mobile/shared/models/kyc_status.dart';
import 'package:coligo_mobile/shared/models/parcel.dart';
import 'package:coligo_mobile/shared/models/trip.dart';

/// Session de test : restauration synchrone vers l'utilisateur fourni (ou
/// « non authentifié »), sans aucun accès stockage / réseau.
class _FakeSession extends SessionController {
  _FakeSession(this._user)
      : super(AuthService(
          client: ApiClient(
              config: AppConfig.resolve(), storage: SecureStorage()),
          storage: SecureStorage(),
        ));

  final AuthUser? _user;

  @override
  Future<void> restore() async {
    state = _user == null
        ? const SessionState(status: SessionStatus.unauthenticated)
        : SessionState(status: SessionStatus.authenticated, user: _user);
  }
}

const _user = AuthUser(
  id: 'u1',
  firstName: 'Estève',
  lastName: 'Cossou',
  email: 'e@example.com',
  isKycVerified: true,
);

List<Override> _overrides({
  AuthUser? user = _user,
  int notif = 0,
  int messages = 0,
  List<Booking> bookings = const [],
  List<Parcel> parcels = const [],
  List<Trip> trips = const [],
  KycStatusModel kyc = const KycStatusModel(status: 'approved'),
  Object? bookingsError,
}) {
  return [
    sessionProvider.overrideWith((ref) => _FakeSession(user)),
    notificationsUnreadCountProvider.overrideWith((ref) => notif),
    messagesUnreadCountProvider.overrideWith((ref) => messages),
    myBookingsProvider.overrideWith((ref) async {
      if (bookingsError != null) throw bookingsError;
      return bookings;
    }),
    myParcelsProvider.overrideWith((ref) => parcels),
    myTripsProvider.overrideWith((ref) => trips),
    kycStatusProvider.overrideWith((ref) => kyc),
  ];
}

/// Écran factice de destination : affiche un marqueur = le chemin atteint.
class _Stub extends StatelessWidget {
  const _Stub(this.marker);
  final String marker;
  @override
  Widget build(BuildContext context) =>
      Scaffold(body: Center(child: Text('stub:$marker')));
}

GoRouter _router() => GoRouter(
      initialLocation: '/',
      routes: [
        GoRoute(path: '/', builder: (_, __) => const HomeScreen()),
        GoRoute(
            path: '/parcels/new',
            builder: (_, __) => const _Stub('parcels-new')),
        GoRoute(
            path: '/parcels/:id',
            builder: (_, s) => _Stub('parcel-${s.pathParameters['id']}')),
        GoRoute(
            path: '/trips/new', builder: (_, __) => const _Stub('trips-new')),
        GoRoute(
            path: '/trips/:id',
            builder: (_, s) => _Stub('trip-${s.pathParameters['id']}')),
        GoRoute(path: '/bookings', builder: (_, __) => const _Stub('bookings')),
        GoRoute(
            path: '/bookings/:id',
            builder: (_, s) => _Stub('booking-${s.pathParameters['id']}')),
        GoRoute(
            path: '/notifications',
            builder: (_, __) => const _Stub('notifications')),
        GoRoute(path: '/wallet', builder: (_, __) => const _Stub('wallet')),
        GoRoute(path: '/support', builder: (_, __) => const _Stub('support')),
        GoRoute(
            path: '/travelers', builder: (_, __) => const _Stub('travelers')),
        GoRoute(path: '/senders', builder: (_, __) => const _Stub('senders')),
        GoRoute(path: '/kyc', builder: (_, __) => const _Stub('kyc')),
      ],
    );

Widget _app(ProviderContainer container, GoRouter router,
        {double textScale = 1.0}) =>
    UncontrolledProviderScope(
      container: container,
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

void main() {
  // Écran haut : l'accueil défile (ListView), pas de débordement vertical.
  void sized(WidgetTester tester, {Size size = const Size(390, 1600)}) {
    tester.view.physicalSize = size;
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
  }

  Future<ProviderContainer> pumpHome(
    WidgetTester tester, {
    List<Override> overrides = const [],
    double textScale = 1.0,
  }) async {
    final container = ProviderContainer(overrides: overrides);
    addTearDown(container.dispose);
    await tester.pumpWidget(_app(container, _router(), textScale: textScale));
    await tester.pump(); // restauration session + résolution des providers
    await tester.pump();
    return container;
  }

  group('HomeActivity.resolve (priorité, pur)', () {
    Booking bk(String id, {String? status, String? pay}) =>
        Booking(id: id, status: status, paymentStatus: pay);

    test('paiement en attente prime sur le reste', () {
      final a = HomeActivity.resolve(
        bookings: [
          bk('b1', status: 'in_transit', pay: 'paid'),
          bk('b2', status: 'accepted', pay: 'unpaid'),
        ],
        parcels: const [],
        trips: const [],
      );
      expect(a?.kind, HomeActivityKind.payment);
      expect(a?.booking?.id, 'b2');
      expect(a?.activeBookingCount, 2);
    });

    test('transit prime sur réservation active simple', () {
      final a = HomeActivity.resolve(
        bookings: [
          bk('b1', status: 'accepted', pay: 'paid'),
          bk('b2', status: 'in_transit', pay: 'paid'),
        ],
        parcels: const [],
        trips: const [],
      );
      expect(a?.kind, HomeActivityKind.inTransit);
      expect(a?.booking?.id, 'b2');
    });

    test('réservations terminées ignorées → colis publié', () {
      final a = HomeActivity.resolve(
        bookings: [bk('b1', status: 'delivered', pay: 'released')],
        parcels: [const Parcel(id: 'p1', status: 'published')],
        trips: const [],
      );
      expect(a?.kind, HomeActivityKind.publishedParcel);
      expect(a?.parcel?.id, 'p1');
    });

    test('trajet à venir quand aucune réservation ni colis actif', () {
      final future = DateTime.now().add(const Duration(days: 5));
      final a = HomeActivity.resolve(
        bookings: const [],
        parcels: const [],
        trips: [Trip(id: 't1', status: 'published', departureDate: future)],
      );
      expect(a?.kind, HomeActivityKind.upcomingTrip);
      expect(a?.trip?.id, 't1');
    });

    test('trajet passé ignoré → null', () {
      final past = DateTime.now().subtract(const Duration(days: 5));
      final a = HomeActivity.resolve(
        bookings: const [],
        parcels: const [],
        trips: [Trip(id: 't1', status: 'published', departureDate: past)],
      );
      expect(a, isNull);
    });

    test('aucune donnée → null', () {
      final a = HomeActivity.resolve(
          bookings: const [], parcels: const [], trips: const []);
      expect(a, isNull);
    });
  });

  group('HomeScreen (intégration)', () {
    testWidgets('starter state quand aucune donnée', (tester) async {
      sized(tester);
      await pumpHome(tester, overrides: _overrides());
      expect(find.text('Envoyez et transportez en confiance'), findsOneWidget);
      expect(find.text('Publier'), findsOneWidget);
    });

    testWidgets('en-tête : salutation avec prénom', (tester) async {
      sized(tester);
      await pumpHome(tester, overrides: _overrides());
      expect(find.text('Bonjour Estève'), findsOneWidget);
    });

    testWidgets('réservation à payer → carte + CTA Payer', (tester) async {
      sized(tester);
      await pumpHome(
        tester,
        overrides: _overrides(bookings: [
          const Booking(
            id: 'bk-12345678',
            status: 'accepted',
            paymentStatus: 'unpaid',
            priceUsd: 42,
            currency: 'USD',
            parcel: Parcel(
              id: 'p1',
              departureCity: 'Paris',
              departureCountry: 'France',
              arrivalCity: 'Dakar',
              arrivalCountry: 'Sénégal',
              status: 'booked',
            ),
          ),
        ]),
      );
      expect(find.text('Votre activité'), findsOneWidget);
      expect(find.text('Payer'), findsOneWidget);
      expect(find.text('Paris'), findsOneWidget);
    });

    testWidgets('colis en transit → CTA Voir le suivi', (tester) async {
      sized(tester);
      await pumpHome(
        tester,
        overrides: _overrides(bookings: [
          const Booking(
            id: 'bk-transit1',
            status: 'in_transit',
            paymentStatus: 'paid',
            parcel: Parcel(
              id: 'p1',
              departureCity: 'Lyon',
              arrivalCity: 'Abidjan',
              status: 'in_transit',
            ),
          ),
        ]),
      );
      expect(find.text('Voir le suivi'), findsOneWidget);
    });

    testWidgets('trajet à venir → CTA Voir détails', (tester) async {
      sized(tester);
      final future = DateTime.now().add(const Duration(days: 3));
      await pumpHome(
        tester,
        overrides: _overrides(trips: [
          Trip(
            id: 't1',
            status: 'published',
            departureCity: 'Nice',
            arrivalCity: 'Tunis',
            departureDate: future,
          ),
        ]),
      );
      expect(find.text('Voir détails'), findsOneWidget);
      expect(find.text('Nice'), findsOneWidget);
    });

    testWidgets('KYC requis → bannière visible', (tester) async {
      sized(tester);
      await pumpHome(
        tester,
        overrides: _overrides(
          user: const AuthUser(
            id: 'u1',
            firstName: 'Sam',
            lastName: 'K',
            email: 'e@e.com',
            isKycVerified: false,
          ),
          kyc: const KycStatusModel(),
        ),
      );
      expect(find.text('Vérifiez votre identité'), findsOneWidget);
      expect(find.text('Vérifier'), findsOneWidget);
    });

    testWidgets('KYC validé → aucune bannière', (tester) async {
      sized(tester);
      await pumpHome(tester, overrides: _overrides());
      expect(find.text('Vérifiez votre identité'), findsNothing);
      expect(find.text('Vérification en cours'), findsNothing);
    });

    testWidgets('ouvre le bottom sheet « Publier » (deux choix)',
        (tester) async {
      sized(tester);
      await pumpHome(tester, overrides: _overrides());
      await tester.tap(find.text('Publier'));
      await tester.pumpAndSettle();
      expect(find.text('Envoyer un colis'), findsOneWidget);
      expect(find.text('Publier un trajet'), findsOneWidget);
    });

    testWidgets('choix « Envoyer un colis » → route /parcels/new',
        (tester) async {
      sized(tester);
      await pumpHome(tester, overrides: _overrides());
      await tester.tap(find.text('Publier'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Envoyer un colis'));
      await tester.pumpAndSettle();
      expect(find.text('stub:parcels-new'), findsOneWidget);
    });

    testWidgets('CTA Payer → route /bookings/:id', (tester) async {
      sized(tester);
      await pumpHome(
        tester,
        overrides: _overrides(bookings: [
          const Booking(
            id: 'bk-777',
            status: 'accepted',
            paymentStatus: 'unpaid',
            parcel: Parcel(
                id: 'p1', departureCity: 'Paris', arrivalCity: 'Dakar'),
          ),
        ]),
      );
      await tester.tap(find.text('Payer'));
      await tester.pumpAndSettle();
      expect(find.text('stub:booking-bk-777'), findsOneWidget);
    });

    testWidgets('cloche notifications → route /notifications', (tester) async {
      sized(tester);
      await pumpHome(tester, overrides: _overrides(notif: 5));
      await tester.tap(find.byIcon(LucideIcons.bell));
      await tester.pumpAndSettle();
      expect(find.text('stub:notifications'), findsOneWidget);
    });

    testWidgets('accès « Portefeuille » → route /wallet', (tester) async {
      sized(tester);
      await pumpHome(tester, overrides: _overrides(parcels: [
        const Parcel(id: 'p1', status: 'published', departureCity: 'A'),
      ]));
      await tester.tap(find.text('Portefeuille'));
      await tester.pumpAndSettle();
      expect(find.text('stub:wallet'), findsOneWidget);
    });

    testWidgets('erreur réservations → dégradation partielle (en-tête reste)',
        (tester) async {
      sized(tester);
      await pumpHome(
        tester,
        overrides: _overrides(bookingsError: Exception('boom')),
      );
      // L'en-tête et les actions restent affichés malgré l'échec.
      expect(find.text('Bonjour Estève'), findsOneWidget);
      expect(find.text('Accès rapides'), findsOneWidget);
      // Aucune erreur backend brute exposée.
      expect(find.textContaining('boom'), findsNothing);
    });

    testWidgets('text scaling ×1.6 sans exception (carte riche)',
        (tester) async {
      sized(tester);
      await pumpHome(
        tester,
        textScale: 1.6,
        overrides: _overrides(bookings: [
          const Booking(
            id: 'bk-12345678',
            status: 'accepted',
            paymentStatus: 'unpaid',
            priceUsd: 42,
            currency: 'USD',
            parcel: Parcel(
                id: 'p1', departureCity: 'Paris', arrivalCity: 'Dakar'),
          ),
        ]),
      );
      expect(tester.takeException(), isNull);
    });

    testWidgets('plus de toggle de rôle ni de hero dégradé (ancien design)',
        (tester) async {
      sized(tester);
      await pumpHome(tester, overrides: _overrides());
      expect(find.text('Expéditeur'), findsNothing);
      expect(find.text('Voyageur'), findsNothing);
      expect(find.textContaining('Envoyez des colis,'), findsNothing);
    });

    testWidgets('Semantics : action « Publier » est un bouton étiqueté',
        (tester) async {
      sized(tester);
      final handle = tester.ensureSemantics();
      await pumpHome(tester, overrides: _overrides());
      expect(find.bySemanticsLabel('Publier'), findsWidgets);
      handle.dispose();
    });

    // Validation responsive (aucun émulateur mobile disponible) : trois
    // gabarits téléphone courants, carte d'activité riche, sans exception.
    for (final size in const [
      Size(360, 1200), // petit (ex. Pixel 4a)
      Size(390, 1200), // moyen (ex. iPhone 13)
      Size(430, 1200), // grand (ex. iPhone 15 Pro Max)
    ]) {
      testWidgets('rendu sans overflow à ${size.width.toInt()} px de large',
          (tester) async {
        sized(tester, size: size);
        await pumpHome(
          tester,
          overrides: _overrides(bookings: [
            const Booking(
              id: 'bk-12345678',
              status: 'accepted',
              paymentStatus: 'unpaid',
              priceUsd: 42,
              currency: 'USD',
              parcel: Parcel(
                id: 'p1',
                departureCity: 'Paris',
                departureCountry: 'France',
                arrivalCity: 'Dakar',
                arrivalCountry: 'Sénégal',
              ),
            ),
          ]),
        );
        expect(tester.takeException(), isNull);
        expect(find.text('Payer'), findsOneWidget);
      });
    }
  });
}
