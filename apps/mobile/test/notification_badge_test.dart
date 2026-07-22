// Tests widget du badge de la cloche (accueil) piloté par le compteur non lus.
// Session et compteur injectés, aucun réseau, aucun accès stockage.

import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:coligo_mobile/core/config/app_config.dart';
import 'package:coligo_mobile/core/network/api_client.dart';
import 'package:coligo_mobile/core/storage/secure_storage.dart';
import 'package:coligo_mobile/features/auth/auth_service.dart';
import 'package:coligo_mobile/features/auth/session_controller.dart';
import 'package:coligo_mobile/features/home/home_screen.dart';
import 'package:coligo_mobile/features/notifications/notification_providers.dart';
import 'package:coligo_mobile/app/providers.dart';

/// Session de test (restore no-op → aucun accès stockage).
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

Widget _wrap(int unreadCount) => ProviderScope(
      overrides: [
        sessionProvider.overrideWith((ref) => _NoopSession()),
        notificationsUnreadCountProvider.overrideWith((ref) => unreadCount),
      ],
      child: const MaterialApp(
        locale: Locale('fr'),
        supportedLocales: [Locale('fr'), Locale('en')],
        localizationsDelegates: [
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
        home: HomeScreen(),
      ),
    );

void main() {
  void tall(WidgetTester tester) {
    tester.view.physicalSize = const Size(1400, 3600);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
  }

  Future<void> settle(WidgetTester tester) async {
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 50));
  }

  testWidgets('Badge affiche le compteur (5)', (tester) async {
    tall(tester);
    await tester.pumpWidget(_wrap(5));
    await settle(tester);
    expect(find.text('5'), findsOneWidget);
  });

  testWidgets('Badge masqué si compteur = 0', (tester) async {
    tall(tester);
    await tester.pumpWidget(_wrap(0));
    await settle(tester);
    expect(find.text('0'), findsNothing);
  });

  testWidgets('Badge affiche 99+ si > 99', (tester) async {
    tall(tester);
    await tester.pumpWidget(_wrap(150));
    await settle(tester);
    expect(find.text('99+'), findsOneWidget);
  });
}
