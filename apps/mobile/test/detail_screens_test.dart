// Tests des pages détail colis / trajet (lecture seule via GoRouter.extra) et
// vérification que les routes `/parcels/:id` et `/trips/:id` existent.

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

import 'package:coligo_mobile/app/providers.dart';
import 'package:coligo_mobile/app/router.dart';
import 'package:coligo_mobile/features/parcels/parcel_detail_screen.dart';
import 'package:coligo_mobile/features/trips/trip_detail_screen.dart';
import 'package:coligo_mobile/shared/models/parcel.dart';
import 'package:coligo_mobile/shared/models/trip.dart';

// Canal réel du plugin flutter_secure_storage 9.x (nécessaire pour que le mock
// intercepte `read` : sinon le plugin lève MissingPluginException).
const _secureStorageChannel =
    MethodChannel('plugins.it_nomads.com/flutter_secure_storage');

Widget _wrap(Widget child) => ProviderScope(
      child: MaterialApp(
        locale: const Locale('fr'),
        supportedLocales: const [Locale('fr'), Locale('en')],
        localizationsDelegates: const [
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
        home: child,
      ),
    );

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(_secureStorageChannel, (call) async {
      switch (call.method) {
        case 'readAll':
          return <String, String>{};
        case 'read':
          return null;
        default:
          return null;
      }
    });
  });

  tearDown(() {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(_secureStorageChannel, null);
  });

  testWidgets('ParcelDetailScreen affiche les infos du colis', (tester) async {
    const parcel = Parcel(
      id: 'p1',
      title: 'Cadeau anniversaire',
      category: 'gift',
      weightKg: 2.5,
      departureCity: 'Paris',
      departureCountry: 'France',
      arrivalCity: 'Cotonou',
      arrivalCountry: 'Bénin',
      status: 'published',
    );
    await tester.pumpWidget(
      _wrap(const ParcelDetailScreen(parcelId: 'p1', parcel: parcel)),
    );
    await tester.pump();

    expect(find.text('Cadeau anniversaire'), findsOneWidget);
    expect(find.text('Publié'), findsWidgets);
  });

  testWidgets('ParcelDetailScreen sans données affiche un message clair',
      (tester) async {
    await tester.pumpWidget(
      _wrap(const ParcelDetailScreen(parcelId: 'p1')),
    );
    await tester.pump();

    expect(find.textContaining('Détails indisponibles'), findsOneWidget);
  });

  testWidgets('TripDetailScreen affiche le voyageur', (tester) async {
    const trip = Trip(
      id: 't1',
      travelerName: 'Awa Diallo',
      departureCity: 'Dakar',
      departureCountry: 'Sénégal',
      arrivalCity: 'Paris',
      arrivalCountry: 'France',
      availableWeightKg: 8,
      status: 'published',
    );
    await tester.pumpWidget(
      _wrap(const TripDetailScreen(tripId: 't1', trip: trip)),
    );
    await tester.pump();

    expect(find.text('Awa Diallo'), findsOneWidget);
  });

  test('les routes détail colis / trajet existent', () async {
    final container = ProviderContainer();
    addTearDown(container.dispose);

    // Laisse la restauration de session (storage mocké → null) se terminer
    // AVANT le dispose du container : sinon `SessionController` écrit son état
    // après dispose quand le Future asynchrone se résout, ce qui pollue les
    // autres tests de la suite (flakiness observée).
    await container.read(sessionProvider.notifier).restore();

    final router = container.read(routerProvider);
    final paths = <String>[];
    void collect(List<RouteBase> routes) {
      for (final r in routes) {
        if (r is GoRoute) paths.add(r.path);
        collect(r.routes);
      }
    }

    collect(router.configuration.routes);
    expect(paths, contains('/parcels/:id'));
    expect(paths, contains('/trips/:id'));
  });
}
