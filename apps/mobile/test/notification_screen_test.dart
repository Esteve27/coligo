// Tests widget de l'écran notifications : erreurs mark read / mark all read
// affichées proprement (SnackBar), sans crash. Service injecté, aucun réseau.

import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:coligo_mobile/app/providers.dart';
import 'package:coligo_mobile/core/config/app_config.dart';
import 'package:coligo_mobile/core/network/api_client.dart';
import 'package:coligo_mobile/core/storage/secure_storage.dart';
import 'package:coligo_mobile/features/notifications/notification_service.dart';
import 'package:coligo_mobile/features/notifications/notifications_screen.dart';
import 'package:coligo_mobile/shared/models/notification_item.dart';

/// Service factice : liste une notif non lue ; `mark*` échouent (réseau).
class _FailingMarkService extends NotificationService {
  _FailingMarkService()
      : super(ApiClient(config: AppConfig.resolve(), storage: SecureStorage()));

  @override
  Future<List<NotificationItem>> list() async => const [
        NotificationItem(
          id: '1',
          title: 'Réservation acceptée',
          status: 'unread',
          type: 'system',
        ),
      ];

  @override
  Future<int> getUnreadCount() async => 1;

  @override
  Future<void> markAsRead(String id) async => throw Exception('network down');

  @override
  Future<void> markAllAsRead() async => throw Exception('network down');
}

Widget _wrap() => ProviderScope(
      overrides: [
        notificationServiceProvider.overrideWithValue(_FailingMarkService()),
      ],
      child: const MaterialApp(
        locale: Locale('fr'),
        supportedLocales: [Locale('fr'), Locale('en')],
        localizationsDelegates: [
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
        home: NotificationsScreen(),
      ),
    );

void main() {
  void tall(WidgetTester tester) {
    tester.view.physicalSize = const Size(1400, 3000);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
  }

  testWidgets('Erreur "tout marquer lu" → SnackBar clair, aucun crash',
      (tester) async {
    tall(tester);
    await tester.pumpWidget(_wrap());
    await tester.pumpAndSettle();

    // Le bouton "tout marquer lu" apparaît car il existe une notif non lue.
    final markAll = find.byIcon(LucideIcons.checkCheck);
    expect(markAll, findsOneWidget);

    await tester.tap(markAll);
    await tester.pump(); // déclenche l'async
    await tester.pump(const Duration(milliseconds: 50));

    expect(find.text('Impossible de tout marquer comme lu. Réessayez.'),
        findsOneWidget);
  });

  testWidgets('Erreur "marquer lu" (tap carte) → SnackBar clair, aucun crash',
      (tester) async {
    tall(tester);
    await tester.pumpWidget(_wrap());
    await tester.pumpAndSettle();

    // Tap sur la carte de la notification non lue.
    await tester.tap(find.text('Réservation acceptée'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 50));

    expect(find.text('Impossible de marquer comme lu. Réessayez.'),
        findsOneWidget);
  });
}
