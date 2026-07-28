// Tests de navigation & shell (PHASE 91-B).
//
// Couvre : dérivation du badge Messages (sans réseau), composant
// ColiTripBottomNav (5 destinations, sélection, badge 99+, cible tactile,
// text scaling), intégration MainShell (labels, changement d'onglet, no-op au
// re-tap de l'onglet actif, conservation d'état via IndexedStack, SafeArea,
// badge), et réduction des transitions quand disableAnimations est actif.
// Aucun réseau : session no-op + providers de données surchargés.

import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:coligo_mobile/app/main_shell.dart';
import 'package:coligo_mobile/app/providers.dart';
import 'package:coligo_mobile/app/shell_controller.dart';
import 'package:coligo_mobile/core/config/app_config.dart';
import 'package:coligo_mobile/core/network/api_client.dart';
import 'package:coligo_mobile/core/storage/secure_storage.dart';
import 'package:coligo_mobile/features/auth/auth_service.dart';
import 'package:coligo_mobile/features/auth/session_controller.dart';
import 'package:coligo_mobile/features/messages/message_providers.dart';
import 'package:coligo_mobile/features/notifications/notification_providers.dart';
import 'package:coligo_mobile/shared/design_system/colitrip_design_system.dart';
import 'package:coligo_mobile/shared/models/booking.dart';
import 'package:coligo_mobile/shared/models/conversation.dart';
import 'package:coligo_mobile/shared/models/kyc_status.dart';
import 'package:coligo_mobile/shared/models/parcel.dart';
import 'package:coligo_mobile/shared/models/trip.dart';

/// Session de test (restore no-op → aucun accès stockage / réseau).
class _NoopSession extends SessionController {
  _NoopSession()
      : super(AuthService(
          client: ApiClient(
              config: AppConfig.resolve(), storage: SecureStorage()),
          storage: SecureStorage(),
        ));

  @override
  Future<void> restore() async {}
}

List<Override> _shellOverrides({List<Conversation> conversations = const []}) {
  return [
    sessionProvider.overrideWith((ref) => _NoopSession()),
    notificationsUnreadCountProvider.overrideWith((ref) => 0),
    myParcelsProvider.overrideWith((ref) => <Parcel>[]),
    myTripsProvider.overrideWith((ref) => <Trip>[]),
    conversationsProvider.overrideWith((ref) => conversations),
    // Le shell monte l'accueil (IndexedStack) : ses sources doivent être
    // neutralisées pour éviter tout appel réseau réel (PHASE 91-C).
    myBookingsProvider.overrideWith((ref) => <Booking>[]),
    kycStatusProvider.overrideWith((ref) => const KycStatusModel(status: 'approved')),
  ];
}

Widget _shellApp(ProviderContainer container) => UncontrolledProviderScope(
      container: container,
      child: MaterialApp(
        theme: ColiTripTheme.light,
        locale: const Locale('fr'),
        supportedLocales: const [Locale('fr'), Locale('en')],
        localizationsDelegates: const [
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
        home: const MainShell(),
      ),
    );

void main() {
  // Écran haut et large : les écrans racines réels ne débordent pas.
  void tall(WidgetTester tester) {
    tester.view.physicalSize = const Size(1400, 3600);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
  }

  Finder navText(String label) => find.descendant(
        of: find.byType(ColiTripBottomNav),
        matching: find.text(label),
      );

  group('Badge Messages (dérivé, sans réseau)', () {
    test('somme les non-lus des conversations', () {
      final container = ProviderContainer(
        overrides: _shellOverrides(conversations: const [
          Conversation(bookingId: 'b1', unreadCount: 3),
          Conversation(bookingId: 'b2', unreadCount: 2),
          Conversation(bookingId: 'b3'),
        ]),
      );
      addTearDown(container.dispose);
      expect(container.read(messagesUnreadCountProvider), 5);
    });

    test('vaut 0 sans conversation', () {
      final container = ProviderContainer(overrides: _shellOverrides());
      addTearDown(container.dispose);
      expect(container.read(messagesUnreadCountProvider), 0);
    });
  });

  group('ColiTripBottomNav (composant)', () {
    const destinations = [
      ColiTripNavDestination(
          icon: Icons.home_outlined, activeIcon: Icons.home, label: 'Accueil'),
      ColiTripNavDestination(
          icon: Icons.mail_outline,
          activeIcon: Icons.mail,
          label: 'Messages',
          badgeCount: 150),
    ];

    testWidgets('affiche les libellés et le badge 99+', (tester) async {
      await tester.pumpWidget(MaterialApp(
        home: Scaffold(
          bottomNavigationBar: ColiTripBottomNav(
            currentIndex: 0,
            onSelect: (_) {},
            destinations: destinations,
          ),
        ),
      ));
      expect(find.text('Accueil'), findsOneWidget);
      expect(find.text('Messages'), findsOneWidget);
      expect(find.text('99+'), findsOneWidget);
    });

    testWidgets('la sélection remonte le bon index', (tester) async {
      int? selected;
      await tester.pumpWidget(MaterialApp(
        home: Scaffold(
          bottomNavigationBar: ColiTripBottomNav(
            currentIndex: 0,
            onSelect: (i) => selected = i,
            destinations: destinations,
          ),
        ),
      ));
      await tester.tap(find.text('Messages'));
      expect(selected, 1);
    });

    testWidgets('cible tactile >= 48 dp', (tester) async {
      await tester.pumpWidget(MaterialApp(
        home: Scaffold(
          bottomNavigationBar: ColiTripBottomNav(
            currentIndex: 0,
            onSelect: (_) {},
            destinations: destinations,
          ),
        ),
      ));
      final size = tester.getSize(find.byType(ColiTripBottomNav));
      expect(size.height, greaterThanOrEqualTo(48));
    });

    testWidgets('supporte un text scaling élevé sans exception',
        (tester) async {
      await tester.pumpWidget(MaterialApp(
        home: MediaQuery(
          data: const MediaQueryData(textScaler: TextScaler.linear(1.6)),
          child: Scaffold(
            bottomNavigationBar: ColiTripBottomNav(
              currentIndex: 0,
              onSelect: (_) {},
              destinations: destinations,
            ),
          ),
        ),
      ));
      expect(tester.takeException(), isNull);
    });
  });

  group('MainShell (intégration)', () {
    testWidgets('affiche les 5 destinations', (tester) async {
      tall(tester);
      final container = ProviderContainer(overrides: _shellOverrides());
      addTearDown(container.dispose);
      await tester.pumpWidget(_shellApp(container));
      await tester.pump();

      for (final label in ['Accueil', 'Mes colis', 'Mes trajets', 'Messages',
        'Compte']) {
        expect(navText(label), findsOneWidget);
      }
    });

    testWidgets('conserve l’état des 5 onglets (IndexedStack)', (tester) async {
      tall(tester);
      final container = ProviderContainer(overrides: _shellOverrides());
      addTearDown(container.dispose);
      await tester.pumpWidget(_shellApp(container));
      await tester.pump();

      final stack = tester.widget<IndexedStack>(find.byType(IndexedStack));
      expect(stack.children.length, 5);
      expect(stack.index, 0);
    });

    testWidgets('changer d’onglet met à jour l’index actif', (tester) async {
      tall(tester);
      final container = ProviderContainer(overrides: _shellOverrides());
      addTearDown(container.dispose);
      await tester.pumpWidget(_shellApp(container));
      await tester.pump();

      await tester.tap(navText('Mes trajets'));
      await tester.pump();
      expect(container.read(shellTabProvider), 2);
      expect(
        tester.widget<IndexedStack>(find.byType(IndexedStack)).index,
        2,
      );
    });

    testWidgets('re-toucher l’onglet actif ne change rien (aucun empilement)',
        (tester) async {
      tall(tester);
      final container = ProviderContainer(overrides: _shellOverrides());
      addTearDown(container.dispose);
      await tester.pumpWidget(_shellApp(container));
      await tester.pump();

      await tester.tap(navText('Accueil')); // onglet déjà actif (index 0)
      await tester.pump();
      expect(container.read(shellTabProvider), 0);
    });

    testWidgets('SafeArea présent dans la barre de navigation', (tester) async {
      tall(tester);
      final container = ProviderContainer(overrides: _shellOverrides());
      addTearDown(container.dispose);
      await tester.pumpWidget(_shellApp(container));
      await tester.pump();

      expect(
        find.descendant(
          of: find.byType(ColiTripBottomNav),
          matching: find.byType(SafeArea),
        ),
        findsOneWidget,
      );
    });

    testWidgets('affiche le badge Messages à partir des non-lus dérivés',
        (tester) async {
      tall(tester);
      final container = ProviderContainer(
        overrides: _shellOverrides(conversations: const [
          Conversation(bookingId: 'b1', unreadCount: 4),
        ]),
      );
      addTearDown(container.dispose);
      await tester.pumpWidget(_shellApp(container));
      await tester.pump();

      expect(navText('4'), findsOneWidget);
    });
  });

  group('Transitions', () {
    testWidgets('disableAnimations réduit la durée de mouvement à zéro',
        (tester) async {
      late Duration resolved;
      await tester.pumpWidget(MaterialApp(
        home: MediaQuery(
          data: const MediaQueryData(disableAnimations: true),
          child: Builder(
            builder: (context) {
              resolved =
                  ColiTripMotion.resolve(context, ColiTripMotion.standard);
              return const SizedBox();
            },
          ),
        ),
      ));
      expect(resolved, Duration.zero);
    });
  });
}
