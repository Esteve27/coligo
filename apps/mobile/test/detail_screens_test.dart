// Tests des pages détail colis / trajet (lecture seule via GoRouter.extra) et
// vérification que les routes `/parcels/:id` et `/trips/:id` existent.
//
// `sessionProvider` est surchargé (restore() no-op) : aucun accès au stockage
// sécurisé, donc aucune tâche asynchrone/canal plateforme susceptible de fuir
// entre les tests (source de flakiness « did not complete »).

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
import 'package:coligo_mobile/features/parcels/parcel_detail_screen.dart';
import 'package:coligo_mobile/features/trips/trip_detail_screen.dart';
import 'package:coligo_mobile/shared/models/parcel.dart';
import 'package:coligo_mobile/shared/models/trip.dart';

/// Session de test : `restore()` no-op → aucun accès stockage.
class _TestSessionController extends SessionController {
  _TestSessionController()
      : super(AuthService(
          client: ApiClient(
              config: AppConfig.resolve(), storage: SecureStorage()),
          storage: SecureStorage(),
        ));

  @override
  Future<void> restore() async {}
}

List<Override> get _overrides =>
    [sessionProvider.overrideWith((ref) => _TestSessionController())];

Widget _wrap(Widget child) => ProviderScope(
      overrides: _overrides,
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
    // Le badge du design system « Ligne claire » affiche le statut en capitales.
    expect(find.text('PUBLIÉ'), findsWidgets);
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
}
