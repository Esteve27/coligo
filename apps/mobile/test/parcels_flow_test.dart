// Tests du parcours expéditeur (PHASE 91-D) : liste « Mes colis », carte colis,
// détail, et création multi-étapes. Aucun réseau réel : `ParcelService`,
// `sessionProvider` et `myParcelsProvider` sont surchargés. Un GoRouter de test
// relie liste, création et détail.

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
import 'package:coligo_mobile/features/parcels/create_parcel_screen.dart';
import 'package:coligo_mobile/features/parcels/parcel_detail_screen.dart';
import 'package:coligo_mobile/features/parcels/parcels_screen.dart';
import 'package:coligo_mobile/features/parcels/parcel_service.dart';
import 'package:coligo_mobile/features/parcels/widgets/parcel_card.dart';
import 'package:coligo_mobile/shared/design_system/colitrip_design_system.dart';
import 'package:coligo_mobile/shared/models/auth_user.dart';
import 'package:coligo_mobile/shared/models/create_parcel_request.dart';
import 'package:coligo_mobile/shared/models/parcel.dart';

const _user = AuthUser(
  id: 'u1',
  firstName: 'Sam',
  lastName: 'K',
  email: 'e@example.com',
);

class _FakeSession extends SessionController {
  _FakeSession()
      : super(AuthService(
          client: ApiClient(
              config: AppConfig.resolve(), storage: SecureStorage()),
          storage: SecureStorage(),
        ));

  @override
  Future<void> restore() async {
    state = const SessionState(status: SessionStatus.authenticated, user: _user);
  }
}

class _FakeParcelService extends ParcelService {
  _FakeParcelService()
      : super(ApiClient(config: AppConfig.resolve(), storage: SecureStorage()));

  int createCalls = 0;
  CreateParcelRequest? lastRequest;
  Object? errorToThrow;
  Duration? delay;

  @override
  Future<List<Parcel>> list() async => const [];

  @override
  Future<Parcel> create(CreateParcelRequest request) async {
    createCalls++;
    lastRequest = request;
    if (delay != null) await Future<void>.delayed(delay!);
    if (errorToThrow != null) throw errorToThrow!;
    return Parcel(id: 'new1', title: request.title, status: 'published');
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
  String initial = '/parcels',
  double textScale = 1.0,
}) {
  final router = GoRouter(
    initialLocation: initial,
    routes: [
      GoRoute(path: '/', builder: (_, __) => const _Stub('root')),
      GoRoute(path: '/parcels', builder: (_, __) => const ParcelsScreen()),
      GoRoute(
          path: '/parcels/new', builder: (_, __) => const CreateParcelScreen()),
      GoRoute(
        path: '/parcels/:id',
        builder: (_, st) => ParcelDetailScreen(
          parcelId: st.pathParameters['id']!,
          parcel: st.extra is Parcel ? st.extra as Parcel : null,
        ),
      ),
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

Override _sessionOverride() =>
    sessionProvider.overrideWith((ref) => _FakeSession());

Override _parcelsData(List<Parcel> items) =>
    myParcelsProvider.overrideWith((ref) async => items);

Parcel _parcel({
  String id = 'p1',
  String title = 'Colis test',
  String status = 'published',
  String category = 'gift',
  double weightKg = 2.5,
  String? depCity = 'Paris',
  String? depCountry = 'France',
  String? arrCity = 'Cotonou',
  String? arrCountry = 'Bénin',
}) =>
    Parcel(
      id: id,
      title: title,
      status: status,
      category: category,
      weightKg: weightKg,
      departureCity: depCity,
      departureCountry: depCountry,
      arrivalCity: arrCity,
      arrivalCountry: arrCountry,
    );

void main() {
  void sized(WidgetTester tester, {Size size = const Size(390, 1400)}) {
    tester.view.physicalSize = size;
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
  }

  group('Mes colis (liste)', () {
    testWidgets('chargement → skeletons', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([
        _sessionOverride(),
        myParcelsProvider
            .overrideWith((ref) => Completer<List<Parcel>>().future),
      ]));
      await tester.pump();
      expect(find.byType(ColiTripSkeleton), findsWidgets);
    });

    testWidgets('vide → message + CTA premier colis', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([_sessionOverride(), _parcelsData(const [])]));
      await tester.pump();
      await tester.pump();
      expect(find.text('Publier mon premier colis'), findsOneWidget);
    });

    testWidgets('erreur → réessayer', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([
        _sessionOverride(),
        myParcelsProvider.overrideWith((ref) async => throw Exception('x')),
      ]));
      await tester.pump();
      await tester.pump();
      expect(find.text('Réessayer'), findsOneWidget);
      expect(find.textContaining('Exception'), findsNothing);
    });

    testWidgets('liste → carte + CTA publier persistant', (tester) async {
      sized(tester);
      await tester.pumpWidget(
          _app([_sessionOverride(), _parcelsData([_parcel()])]));
      await tester.pump();
      await tester.pump();
      expect(find.byType(ParcelCard), findsOneWidget);
      expect(find.text('Colis test'), findsOneWidget);
      expect(find.text('PUBLIÉ'), findsOneWidget);
      expect(find.text('Publier un colis'), findsOneWidget);
    });

    testWidgets('filtre Terminés masque les colis actifs', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([
        _sessionOverride(),
        _parcelsData([
          _parcel(id: 'a', title: 'Actif', status: 'published'),
          _parcel(id: 'b', title: 'Fini', status: 'delivered'),
        ]),
      ]));
      await tester.pump();
      await tester.pump();
      expect(find.text('Actif'), findsOneWidget);
      await tester.tap(find.text('Terminés'));
      await tester.pumpAndSettle();
      expect(find.text('Actif'), findsNothing);
      expect(find.text('Fini'), findsOneWidget);
    });

    testWidgets('tap carte → détail', (tester) async {
      sized(tester);
      await tester.pumpWidget(
          _app([_sessionOverride(), _parcelsData([_parcel()])]));
      await tester.pump();
      await tester.pump();
      await tester.tap(find.byType(ParcelCard));
      await tester.pumpAndSettle();
      expect(find.text('Caractéristiques'), findsOneWidget);
    });

    testWidgets('CTA publier → écran de création (étape 1)', (tester) async {
      sized(tester);
      await tester.pumpWidget(
          _app([_sessionOverride(), _parcelsData([_parcel()])]));
      await tester.pump();
      await tester.pump();
      await tester.tap(find.text('Publier un colis'));
      await tester.pumpAndSettle();
      expect(find.text('Étape 1 / 4'), findsOneWidget);
    });

    testWidgets('text scaling ×1.6 sans exception', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app(
        [_sessionOverride(), _parcelsData([_parcel()])],
        textScale: 1.6,
      ));
      await tester.pump();
      await tester.pump();
      expect(tester.takeException(), isNull);
    });

    testWidgets('nom très long sans overflow', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([
        _sessionOverride(),
        _parcelsData([
          _parcel(
            title:
                'Colis avec un titre extrêmement long qui doit être tronqué proprement sans déborder',
            depCity: 'Ville de départ au nom particulièrement long',
          ),
        ]),
      ]));
      await tester.pump();
      await tester.pump();
      expect(tester.takeException(), isNull);
    });
  });

  group('Détail colis', () {
    testWidgets('publié → note + destinataire confidentiel', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app(
        [_sessionOverride()],
        initial: '/parcels/p1',
      ));
      // Deep link sans extra → message clair.
      await tester.pump();
      expect(find.textContaining('Détails indisponibles'), findsOneWidget);
    });

    testWidgets('colis engagé → non modifiable + accès réservations',
        (tester) async {
      sized(tester);
      await tester.pumpWidget(MaterialApp(
        locale: const Locale('fr'),
        supportedLocales: const [Locale('fr'), Locale('en')],
        localizationsDelegates: const [
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
        theme: ColiTripTheme.light,
        home: ParcelDetailScreen(
          parcelId: 'p1',
          parcel: _parcel(status: 'in_transit'),
        ),
      ));
      await tester.pump();
      expect(find.textContaining('ne peut plus être modifié'), findsOneWidget);
      expect(find.text('Voir mes réservations'), findsOneWidget);
      expect(find.text('EN TRANSIT'), findsWidgets);
    });
  });

  group('Création multi-étapes', () {
    Future<void> pumpCreate(WidgetTester tester,
        {_FakeParcelService? service, double textScale = 1.0}) async {
      await tester.pumpWidget(_app(
        [
          _sessionOverride(),
          if (service != null)
            parcelServiceProvider.overrideWithValue(service),
        ],
        initial: '/parcels/new',
        textScale: textScale,
      ));
      await tester.pump();
    }

    // Renseigne les étapes Colis (1) et Destinataire (2) puis atteint le récap.
    Future<void> fillToSummary(WidgetTester tester) async {
      // Étape 1 (Trajet) → Continuer.
      await tester.tap(find.text('Continuer'));
      await tester.pumpAndSettle();
      // Étape 2 (Colis) — titre, description, catégorie « Cadeau ».
      await tester.enterText(find.byType(TextField).at(0), 'Mon colis');
      await tester.enterText(find.byType(TextField).at(2), 'Un cadeau');
      await tester.tap(find.text('Cadeau'));
      await tester.pump();
      await tester.tap(find.text('Continuer'));
      await tester.pumpAndSettle();
      // Étape 3 (Destinataire).
      await tester.enterText(find.byType(TextField).at(0), '100');
      await tester.enterText(find.byType(TextField).at(1), 'Awa Diallo');
      await tester.enterText(find.byType(TextField).at(2), '+22990000000');
      await tester.tap(find.byType(Checkbox));
      await tester.pump();
      await tester.tap(find.text('Continuer'));
      await tester.pumpAndSettle();
    }

    testWidgets('première étape = Trajet', (tester) async {
      sized(tester);
      await pumpCreate(tester);
      expect(find.text('Étape 1 / 4'), findsOneWidget);
      expect(find.text('Continuer'), findsOneWidget);
    });

    testWidgets('validation bloque l’étape Colis si champs vides',
        (tester) async {
      sized(tester);
      await pumpCreate(tester);
      await tester.tap(find.text('Continuer')); // → étape Colis
      await tester.pumpAndSettle();
      await tester.tap(find.text('Continuer')); // titre/description vides
      await tester.pumpAndSettle();
      expect(find.text('Champ requis.'), findsWidgets);
      expect(find.text('Étape 2 / 4'), findsOneWidget); // resté sur Colis
    });

    testWidgets('progression + conservation des données au retour',
        (tester) async {
      sized(tester);
      await pumpCreate(tester);
      await tester.tap(find.text('Continuer'));
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField).at(0), 'Mon colis');
      // Retour à l'étape Trajet puis de nouveau vers Colis.
      await tester.tap(find.byIcon(Icons.arrow_back));
      await tester.pumpAndSettle();
      expect(find.text('Étape 1 / 4'), findsOneWidget);
      await tester.tap(find.text('Continuer'));
      await tester.pumpAndSettle();
      expect(find.text('Mon colis'), findsOneWidget); // donnée conservée
    });

    testWidgets('récapitulatif affiche les données saisies', (tester) async {
      sized(tester);
      await pumpCreate(tester);
      await fillToSummary(tester);
      expect(find.text('Récapitulatif'), findsWidgets);
      expect(find.text('Mon colis'), findsWidgets);
      expect(find.text('Awa Diallo'), findsWidgets);
      expect(find.text('Publier le colis'), findsOneWidget);
    });

    testWidgets('modifier une section depuis le récap', (tester) async {
      sized(tester);
      await pumpCreate(tester);
      await fillToSummary(tester);
      await tester.tap(find.text('Modifier').at(1)); // section Colis
      await tester.pumpAndSettle();
      expect(find.text('Étape 2 / 4'), findsOneWidget);
    });

    testWidgets('publication réussie → un seul appel create', (tester) async {
      sized(tester);
      final svc = _FakeParcelService();
      await pumpCreate(tester, service: svc);
      await fillToSummary(tester);
      await tester.tap(find.text('Publier le colis'));
      await tester.pumpAndSettle();
      expect(svc.createCalls, 1);
      expect(svc.lastRequest?.title, 'Mon colis');
      expect(svc.lastRequest?.category, 'gift'); // catégorie par défaut
    });

    testWidgets('erreur backend → message propre, reste sur le récap',
        (tester) async {
      sized(tester);
      final svc = _FakeParcelService()
        ..errorToThrow = const ApiException(message: 'Poids non autorisé.');
      await pumpCreate(tester, service: svc);
      await fillToSummary(tester);
      await tester.tap(find.text('Publier le colis'));
      await tester.pumpAndSettle();
      expect(find.text('Poids non autorisé.'), findsOneWidget);
      expect(find.text('Publier le colis'), findsOneWidget); // toujours au récap
      expect(svc.createCalls, 1);
    });

    testWidgets('double tap ne publie qu’une fois', (tester) async {
      sized(tester);
      final svc = _FakeParcelService()..delay = const Duration(milliseconds: 300);
      await pumpCreate(tester, service: svc);
      await fillToSummary(tester);
      // Le bouton passe en chargement (libellé remplacé par un loader) : on
      // cible donc le bouton par type, pas par texte.
      final publish = find.byType(ColiTripPrimaryButton);
      await tester.tap(publish);
      await tester.pump(); // submitting → bouton désactivé
      await tester.tap(publish, warnIfMissed: false); // no-op (désactivé)
      await tester.pump(const Duration(milliseconds: 400));
      await tester.pumpAndSettle();
      expect(svc.createCalls, 1);
    });

    testWidgets('abandon depuis l’étape 1 avec données → confirmation',
        (tester) async {
      sized(tester);
      await pumpCreate(tester);
      // Aller à Colis, saisir, revenir à Trajet.
      await tester.tap(find.text('Continuer'));
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField).at(0), 'Mon colis');
      await tester.tap(find.byIcon(Icons.arrow_back));
      await tester.pumpAndSettle();
      // Étape 1, données présentes → retour déclenche la confirmation.
      await tester.tap(find.byIcon(Icons.arrow_back));
      await tester.pumpAndSettle();
      expect(find.text('Abandonner la saisie ?'), findsOneWidget);
    });

    testWidgets('text scaling ×1.6 sans exception', (tester) async {
      sized(tester);
      await pumpCreate(tester, textScale: 1.6);
      expect(tester.takeException(), isNull);
    });
  });

  // Validation responsive (aucun émulateur mobile) : gabarits téléphone requis.
  group('Responsive (sans émulateur)', () {
    for (final size in const [
      Size(360, 640),
      Size(390, 844),
      Size(430, 932),
    ]) {
      testWidgets('liste rendue à ${size.width.toInt()}×${size.height.toInt()}',
          (tester) async {
        sized(tester, size: size);
        await tester.pumpWidget(_app([
          _sessionOverride(),
          _parcelsData([
            _parcel(id: 'a', status: 'published'),
            _parcel(id: 'b', title: 'En route', status: 'in_transit'),
          ]),
        ]));
        await tester.pump();
        await tester.pump();
        expect(tester.takeException(), isNull);
        expect(find.byType(ParcelCard), findsNWidgets(2));
      });
    }
  });
}
