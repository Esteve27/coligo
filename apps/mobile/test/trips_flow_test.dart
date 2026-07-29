// Tests du parcours voyageur (PHASE 91-E) : liste « Mes trajets », carte trajet,
// détail, création multi-étapes (avec porte KYC), capacité, et marketplace colis
// (SendersScreen). Aucun réseau réel : services et providers surchargés.

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

import 'package:coligo_mobile/app/providers.dart';
import 'package:coligo_mobile/core/config/app_config.dart';
import 'package:coligo_mobile/core/network/api_client.dart';
import 'package:coligo_mobile/core/network/api_exception.dart';
import 'package:coligo_mobile/core/storage/secure_storage.dart';
import 'package:coligo_mobile/features/auth/auth_service.dart';
import 'package:coligo_mobile/features/auth/session_controller.dart';
import 'package:coligo_mobile/features/marketplace/marketplace_screens.dart';
import 'package:coligo_mobile/features/parcels/parcel_detail_screen.dart';
import 'package:coligo_mobile/features/parcels/widgets/parcel_card.dart';
import 'package:coligo_mobile/features/trips/create_trip_screen.dart';
import 'package:coligo_mobile/features/trips/trip_detail_screen.dart';
import 'package:coligo_mobile/features/trips/trips_screen.dart';
import 'package:coligo_mobile/features/trips/trip_service.dart';
import 'package:coligo_mobile/features/trips/widgets/trip_card.dart';
import 'package:coligo_mobile/shared/design_system/colitrip_design_system.dart';
import 'package:coligo_mobile/shared/models/auth_user.dart';
import 'package:coligo_mobile/shared/models/create_trip_request.dart';
import 'package:coligo_mobile/shared/models/kyc_status.dart';
import 'package:coligo_mobile/shared/models/parcel.dart';
import 'package:coligo_mobile/shared/models/trip.dart';
import 'package:coligo_mobile/shared/trips/trip_capacity.dart';

AuthUser _mkUser({bool verified = true}) => AuthUser(
      id: 'u1',
      firstName: 'Sam',
      lastName: 'K',
      email: 'e@example.com',
      isKycVerified: verified,
    );

class _FakeSession extends SessionController {
  _FakeSession(this._user)
      : super(AuthService(
          client: ApiClient(
              config: AppConfig.resolve(), storage: SecureStorage()),
          storage: SecureStorage(),
        ));

  final AuthUser _user;

  @override
  Future<void> restore() async {
    state = SessionState(status: SessionStatus.authenticated, user: _user);
  }
}

class _FakeTripService extends TripService {
  _FakeTripService()
      : super(ApiClient(config: AppConfig.resolve(), storage: SecureStorage()));

  int createCalls = 0;
  CreateTripRequest? lastRequest;
  Object? errorToThrow;

  @override
  Future<List<Trip>> list() async => const [];

  @override
  Future<List<Trip>> listMine() async => const [];

  @override
  Future<Trip> create(CreateTripRequest request) async {
    createCalls++;
    lastRequest = request;
    if (errorToThrow != null) throw errorToThrow!;
    return const Trip(id: 'new1', status: 'published');
  }
}

class _Stub extends StatelessWidget {
  const _Stub(this.marker);
  final String marker;
  @override
  Widget build(BuildContext context) =>
      Scaffold(body: Center(child: Text('stub:$marker')));
}

Widget _app(
  List<Override> overrides, {
  String initial = '/trips',
  double textScale = 1.0,
}) {
  final router = GoRouter(
    initialLocation: initial,
    routes: [
      GoRoute(path: '/', builder: (_, __) => const _Stub('root')),
      GoRoute(path: '/trips', builder: (_, __) => const TripsScreen()),
      GoRoute(
          path: '/trips/new', builder: (_, __) => const CreateTripScreen()),
      GoRoute(
        path: '/trips/:id',
        builder: (_, st) => TripDetailScreen(
          tripId: st.pathParameters['id']!,
          trip: st.extra is Trip ? st.extra as Trip : null,
        ),
      ),
      GoRoute(path: '/senders', builder: (_, __) => const SendersScreen()),
      GoRoute(
        path: '/parcels/:id',
        builder: (_, st) => ParcelDetailScreen(
          parcelId: st.pathParameters['id']!,
          parcel: st.extra is Parcel ? st.extra as Parcel : null,
        ),
      ),
      GoRoute(path: '/kyc', builder: (_, __) => const _Stub('kyc')),
      GoRoute(path: '/bookings', builder: (_, __) => const _Stub('bookings')),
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

Override _session({bool verified = true}) =>
    sessionProvider.overrideWith((ref) => _FakeSession(_mkUser(verified: verified)));

Override _tripsData(List<Trip> items) =>
    myTripsProvider.overrideWith((ref) async => items);

Override _kyc({String? status}) => kycStatusProvider
    .overrideWith((ref) async => KycStatusModel(status: status));

Trip _trip({
  String id = 't1',
  String status = 'published',
  String? travelerName,
  double? availableWeightKg = 12,
  double? pricePerKgUsd = 9,
  String? depCity = 'Paris',
  String? depCountry = 'France',
  String? arrCity = 'Cotonou',
  String? arrCountry = 'Bénin',
  DateTime? departureDate,
  DateTime? arrivalDate,
}) =>
    Trip(
      id: id,
      status: status,
      travelerName: travelerName,
      availableWeightKg: availableWeightKg,
      pricePerKgUsd: pricePerKgUsd,
      departureCity: depCity,
      departureCountry: depCountry,
      arrivalCity: arrCity,
      arrivalCountry: arrCountry,
      departureDate: departureDate ?? DateTime.now().add(const Duration(days: 5)),
      arrivalDate: arrivalDate ?? DateTime.now().add(const Duration(days: 6)),
    );

void main() {
  void sized(WidgetTester tester, {Size size = const Size(390, 1400)}) {
    tester.view.physicalSize = size;
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
  }

  group('TripCapacity (pur)', () {
    test('null → disponible', () {
      expect(TripCapacity.of(null).state, TripCapacityState.available);
    });
    test('0 kg → complet', () {
      expect(TripCapacity.of(0).state, TripCapacityState.full);
    });
    test('< 2 kg → faible', () {
      expect(TripCapacity.of(1).state, TripCapacityState.low);
    });
    test('>= 2 kg → disponible', () {
      expect(TripCapacity.of(8).state, TripCapacityState.available);
    });
  });

  group('Mes trajets (liste)', () {
    testWidgets('chargement → skeletons', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([
        _session(),
        myTripsProvider.overrideWith((ref) => Completer<List<Trip>>().future),
      ]));
      await tester.pump();
      expect(find.byType(ColiTripSkeleton), findsWidgets);
    });

    testWidgets('vide → CTA premier trajet', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([_session(), _tripsData(const [])]));
      await tester.pump();
      await tester.pump();
      expect(find.text('Publier mon premier trajet'), findsOneWidget);
    });

    testWidgets('erreur → réessayer, aucune fuite technique', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([
        _session(),
        myTripsProvider.overrideWith((ref) async => throw Exception('x')),
      ]));
      await tester.pump();
      await tester.pump();
      expect(find.text('Réessayer'), findsOneWidget);
      expect(find.textContaining('Exception'), findsNothing);
    });

    testWidgets('liste → carte + CTA publier + capacité', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([_session(), _tripsData([_trip()])]));
      await tester.pump();
      await tester.pump();
      expect(find.byType(TripCard), findsOneWidget);
      expect(find.text('PUBLIÉ'), findsOneWidget);
      expect(find.text('Publier un trajet'), findsOneWidget);
      expect(find.textContaining('disponibles'), findsWidgets);
    });

    testWidgets('filtre Terminés masque les trajets à venir', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([
        _session(),
        _tripsData([
          _trip(id: 'a', status: 'published'), // à venir (date future)
          _trip(id: 'b', status: 'completed'),
        ]),
      ]));
      await tester.pump();
      await tester.pump();
      expect(find.byType(TripCard), findsNWidgets(2));
      await tester.tap(find.text('Terminés'));
      await tester.pumpAndSettle();
      expect(find.byType(TripCard), findsOneWidget);
    });

    testWidgets('tap carte → détail', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([_session(), _tripsData([_trip()])]));
      await tester.pump();
      await tester.pump();
      await tester.tap(find.byType(TripCard));
      await tester.pumpAndSettle();
      expect(find.text('Dates'), findsWidgets);
    });

    testWidgets('CTA publier → création (étape 1)', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([
        _session(),
        _tripsData([_trip()]),
        _kyc(status: 'approved'),
      ]));
      await tester.pump();
      await tester.pump();
      await tester.tap(find.text('Publier un trajet'));
      await tester.pumpAndSettle();
      expect(find.text('Étape 1 / 4'), findsOneWidget);
    });

    testWidgets('text scaling ×1.6 + noms longs sans overflow', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app(
        [
          _session(),
          _tripsData([
            _trip(
              travelerName:
                  'Un nom de voyageur particulièrement long à tronquer proprement',
              depCity: 'Ville de départ au nom très long',
            ),
          ]),
        ],
        textScale: 1.6,
      ));
      await tester.pump();
      await tester.pump();
      expect(tester.takeException(), isNull);
    });
  });

  group('Détail trajet', () {
    testWidgets('capacité complète → rouge « Complet »', (tester) async {
      sized(tester);
      await tester.pumpWidget(MaterialApp(
        theme: ColiTripTheme.light,
        locale: const Locale('fr'),
        supportedLocales: const [Locale('fr'), Locale('en')],
        localizationsDelegates: const [
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
        home: ProviderScope(
          overrides: [_session()],
          child: TripDetailScreen(
            tripId: 't1',
            trip: _trip(status: 'in_transit', availableWeightKg: 0),
          ),
        ),
      ));
      await tester.pump();
      expect(find.text('Complet'), findsOneWidget);
      expect(find.text('EN TRANSIT'), findsWidgets);
      // Engagé → non modifiable + accès réservations.
      expect(find.text('Voir mes réservations'), findsOneWidget);
    });

    testWidgets('KYC non vérifié → rappel + vérifier', (tester) async {
      sized(tester);
      await tester.pumpWidget(MaterialApp(
        theme: ColiTripTheme.light,
        locale: const Locale('fr'),
        supportedLocales: const [Locale('fr'), Locale('en')],
        localizationsDelegates: const [
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
        home: ProviderScope(
          overrides: [_session(verified: false)],
          child: TripDetailScreen(tripId: 't1', trip: _trip()),
        ),
      ));
      await tester.pump();
      expect(find.text('Vérifier mon identité'), findsOneWidget);
    });
  });

  group('Création multi-étapes (trajet)', () {
    Future<void> pumpCreate(
      WidgetTester tester, {
      _FakeTripService? service,
      bool verified = true,
      String? kycStatus = 'approved',
      double textScale = 1.0,
    }) async {
      await tester.pumpWidget(_app(
        [
          _session(verified: verified),
          _kyc(status: kycStatus),
          if (service != null) tripServiceProvider.overrideWithValue(service),
        ],
        initial: '/trips/new',
        textScale: textScale,
      ));
      await tester.pump();
      await tester.pump();
    }

    Future<void> toSummary(WidgetTester tester) async {
      await tester.tap(find.text('Continuer')); // Itinéraire → Dates
      await tester.pumpAndSettle();
      await tester.tap(find.text('Continuer')); // Dates → Capacité
      await tester.pumpAndSettle();
      await tester.tap(find.text('Continuer')); // Capacité → Récap
      await tester.pumpAndSettle();
    }

    testWidgets('première étape = Itinéraire', (tester) async {
      sized(tester);
      await pumpCreate(tester);
      expect(find.text('Étape 1 / 4'), findsOneWidget);
    });

    testWidgets('progression + conservation au retour', (tester) async {
      sized(tester);
      await pumpCreate(tester);
      await tester.tap(find.text('Continuer'));
      await tester.pumpAndSettle();
      expect(find.text('Étape 2 / 4'), findsOneWidget);
      await tester.tap(find.byIcon(Icons.arrow_back));
      await tester.pumpAndSettle();
      expect(find.text('Étape 1 / 4'), findsOneWidget);
    });

    testWidgets('capacité invalide bloque', (tester) async {
      sized(tester);
      await pumpCreate(tester);
      await tester.tap(find.text('Continuer'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Continuer'));
      await tester.pumpAndSettle();
      // Étape capacité : vider le poids → invalide.
      await tester.enterText(find.byType(TextField).at(0), '');
      await tester.tap(find.text('Continuer'));
      await tester.pumpAndSettle();
      expect(find.text('Étape 3 / 4'), findsOneWidget); // resté sur capacité
      expect(find.textContaining('nombre valide'), findsOneWidget);
    });

    testWidgets('récap + publication (KYC ok) → un seul appel', (tester) async {
      sized(tester);
      final svc = _FakeTripService();
      await pumpCreate(tester, service: svc);
      await toSummary(tester);
      expect(find.text('Publier le trajet'), findsOneWidget);
      await tester.tap(find.text('Publier le trajet'));
      await tester.pumpAndSettle();
      expect(svc.createCalls, 1);
      expect(svc.lastRequest?.availableWeightKg, 5);
    });

    testWidgets('modifier une section depuis le récap', (tester) async {
      sized(tester);
      await pumpCreate(tester);
      await toSummary(tester);
      await tester.tap(find.text('Modifier').at(2)); // Capacité & tarif
      await tester.pumpAndSettle();
      expect(find.text('Étape 3 / 4'), findsOneWidget);
    });

    testWidgets('KYC non commencé → bloque publication, propose vérifier',
        (tester) async {
      sized(tester);
      final svc = _FakeTripService();
      await pumpCreate(tester, service: svc, verified: false, kycStatus: null);
      await toSummary(tester);
      expect(find.text('Vérifiez votre identité'), findsWidgets);
      expect(find.text('Publier le trajet'), findsNothing);
      expect(find.text('Vérifier mon identité'), findsOneWidget);
      await tester.tap(find.text('Vérifier mon identité'));
      await tester.pumpAndSettle();
      expect(find.text('stub:kyc'), findsOneWidget);
      expect(svc.createCalls, 0);
    });

    testWidgets('KYC en attente → publication désactivée, message clair',
        (tester) async {
      sized(tester);
      final svc = _FakeTripService();
      await pumpCreate(
          tester, service: svc, verified: false, kycStatus: 'pending');
      await toSummary(tester);
      expect(find.text('Vérification en cours'), findsWidgets);
      expect(find.text('Vérifier mon identité'), findsNothing);
      await tester.tap(find.text('Publier le trajet')); // désactivé
      await tester.pumpAndSettle();
      expect(svc.createCalls, 0);
    });

    testWidgets('erreur backend KYC (403) → bascule en vérifier', (tester) async {
      sized(tester);
      final svc = _FakeTripService()
        ..errorToThrow = const ApiException(
            message: 'KYC requis', code: 'TRAVELER_KYC_REQUIRED', statusCode: 403);
      await pumpCreate(tester, service: svc);
      await toSummary(tester);
      await tester.tap(find.text('Publier le trajet'));
      await tester.pumpAndSettle();
      expect(svc.createCalls, 1);
      expect(find.text('Vérifier mon identité'), findsOneWidget);
    });

    testWidgets('erreur backend générique → message propre', (tester) async {
      sized(tester);
      final svc = _FakeTripService()
        ..errorToThrow = const ApiException(message: 'Trajet en double.');
      await pumpCreate(tester, service: svc);
      await toSummary(tester);
      await tester.tap(find.text('Publier le trajet'));
      await tester.pumpAndSettle();
      expect(find.text('Trajet en double.'), findsOneWidget);
    });

    testWidgets('abandon depuis l’étape 1 avec données → confirmation',
        (tester) async {
      sized(tester);
      await pumpCreate(tester);
      // Salir le brouillon : modifier le poids à l'étape Capacité.
      await tester.tap(find.text('Continuer')); // → Dates
      await tester.pumpAndSettle();
      await tester.tap(find.text('Continuer')); // → Capacité
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField).at(0), '9');
      await tester.tap(find.byIcon(Icons.arrow_back)); // → Dates
      await tester.pumpAndSettle();
      await tester.tap(find.byIcon(Icons.arrow_back)); // → Itinéraire
      await tester.pumpAndSettle();
      await tester.tap(find.byIcon(Icons.arrow_back)); // dirty → abandon
      await tester.pumpAndSettle();
      expect(find.text('Abandonner la saisie ?'), findsOneWidget);
    });

    testWidgets('text scaling ×1.6 sans exception', (tester) async {
      sized(tester);
      await pumpCreate(tester, textScale: 1.6);
      expect(tester.takeException(), isNull);
    });
  });

  group('Marketplace colis (SendersScreen)', () {
    Override sendersData(List<Parcel> items) =>
        marketplaceParcelsProvider.overrideWith((ref) async => items);

    Parcel mkParcel(String id, {String? dep = 'France', String? arr = 'Bénin'}) =>
        Parcel(
          id: id,
          title: 'Colis $id',
          status: 'published',
          departureCountry: dep,
          departureCity: 'Ville',
          arrivalCountry: arr,
          arrivalCity: 'Ville',
          weightKg: 3,
        );

    testWidgets('chargement → skeleton', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([
        _session(),
        marketplaceParcelsProvider
            .overrideWith((ref) => Completer<List<Parcel>>().future),
      ], initial: '/senders'));
      await tester.pump();
      expect(find.byType(ColiTripSkeleton), findsWidgets);
    });

    testWidgets('vide → état pédagogique', (tester) async {
      sized(tester);
      await tester.pumpWidget(
          _app([_session(), sendersData(const [])], initial: '/senders'));
      await tester.pump();
      await tester.pump();
      expect(find.text('Aucun colis disponible'), findsOneWidget);
    });

    testWidgets('erreur → réessayer', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([
        _session(),
        marketplaceParcelsProvider
            .overrideWith((ref) async => throw Exception('x')),
      ], initial: '/senders'));
      await tester.pump();
      await tester.pump();
      expect(find.text('Réessayer'), findsOneWidget);
    });

    testWidgets('liste → ParcelCard moderne + bannière voyageur', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([
        _session(),
        sendersData([mkParcel('a'), mkParcel('b')]),
      ], initial: '/senders'));
      await tester.pump();
      await tester.pump();
      expect(find.byType(ParcelCard), findsNWidgets(2));
    });

    testWidgets('tap colis → détail', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([
        _session(),
        sendersData([mkParcel('a')]),
      ], initial: '/senders'));
      await tester.pump();
      await tester.pump();
      await tester.tap(find.byType(ParcelCard).first);
      await tester.pumpAndSettle();
      expect(find.text('Caractéristiques'), findsOneWidget);
    });
  });

  // Validation responsive (aucun émulateur mobile) : gabarits requis.
  group('Responsive (sans émulateur)', () {
    for (final size in const [
      Size(360, 640),
      Size(390, 844),
      Size(430, 932),
    ]) {
      testWidgets('liste trajets à ${size.width.toInt()}×${size.height.toInt()}',
          (tester) async {
        sized(tester, size: size);
        await tester.pumpWidget(_app([
          _session(),
          _tripsData([
            _trip(id: 'a'),
            _trip(id: 'b', status: 'in_transit', availableWeightKg: 1),
          ]),
        ]));
        await tester.pump();
        await tester.pump();
        expect(tester.takeException(), isNull);
        expect(find.byType(TripCard), findsNWidgets(2));
      });
    }
  });
}
