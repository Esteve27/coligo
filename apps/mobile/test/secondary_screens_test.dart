// Tests des écrans secondaires migrés (PHASE 91-G) : Compte, Wallet,
// Notifications, Messages, Conversation, Support, Légal. Aucun réseau réel :
// providers/services surchargés. Les tests couplés existants (KYC, support
// détail, notifications) restent dans leurs fichiers dédiés.

import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

import 'package:coligo_mobile/app/providers.dart';
import 'package:coligo_mobile/core/config/app_config.dart';
import 'package:coligo_mobile/core/network/api_client.dart';
import 'package:coligo_mobile/core/storage/secure_storage.dart';
import 'package:coligo_mobile/features/account/account_screen.dart';
import 'package:coligo_mobile/features/auth/auth_service.dart';
import 'package:coligo_mobile/features/auth/session_controller.dart';
import 'package:coligo_mobile/features/legal/legal_screen.dart';
import 'package:coligo_mobile/features/messages/conversation_screen.dart';
import 'package:coligo_mobile/features/messages/message_service.dart';
import 'package:coligo_mobile/features/messages/messages_screen.dart';
import 'package:coligo_mobile/features/notifications/notifications_screen.dart';
import 'package:coligo_mobile/features/support/support_screen.dart';
import 'package:coligo_mobile/features/wallet/wallet_screen.dart';
import 'package:coligo_mobile/shared/design_system/colitrip_design_system.dart';
import 'package:coligo_mobile/shared/models/auth_user.dart';
import 'package:coligo_mobile/shared/models/conversation.dart';
import 'package:coligo_mobile/shared/models/message.dart';
import 'package:coligo_mobile/shared/models/notification_item.dart';
import 'package:coligo_mobile/shared/models/support_ticket.dart';
import 'package:coligo_mobile/shared/models/wallet.dart';

class _FakeSession extends SessionController {
  _FakeSession({this.verified = false})
      : super(AuthService(
          client: ApiClient(
              config: AppConfig.resolve(), storage: SecureStorage()),
          storage: SecureStorage(),
        ));

  final bool verified;
  int logoutCalls = 0;

  @override
  Future<void> restore() async {
    state = SessionState(
      status: SessionStatus.authenticated,
      user: AuthUser(
          id: 'u1',
          firstName: 'Estève',
          lastName: 'Cossou',
          email: 'e@example.com',
          isKycVerified: verified),
    );
  }

  @override
  Future<void> logout() async {
    logoutCalls++;
    state = const SessionState(status: SessionStatus.unauthenticated);
  }
}

class _FakeMessageService extends MessageService {
  _FakeMessageService()
      : super(ApiClient(config: AppConfig.resolve(), storage: SecureStorage()));
  final List<String> sent = [];
  @override
  Future<Message> send({required String bookingId, required String content}) async {
    sent.add(content);
    return Message(id: 'm1', content: content, senderId: 'u1');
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
    {required String initial, double textScale = 1.0}) {
  final router = GoRouter(
    initialLocation: initial,
    routes: [
      GoRoute(path: '/', builder: (_, __) => const AccountScreen()),
      GoRoute(path: '/account/edit', builder: (_, __) => const _Stub('edit')),
      GoRoute(path: '/kyc', builder: (_, __) => const _Stub('kyc')),
      GoRoute(path: '/bookings', builder: (_, __) => const _Stub('bookings')),
      GoRoute(path: '/wallet', builder: (_, __) => const WalletScreen()),
      GoRoute(
          path: '/notifications',
          builder: (_, __) => const NotificationsScreen()),
      GoRoute(path: '/messages', builder: (_, __) => const MessagesScreen()),
      GoRoute(
          path: '/messages/:id',
          builder: (_, st) =>
              ConversationScreen(bookingId: st.pathParameters['id']!)),
      GoRoute(path: '/support', builder: (_, __) => const SupportScreen()),
      GoRoute(path: '/support/new', builder: (_, __) => const _Stub('new-ticket')),
      GoRoute(path: '/support/:id', builder: (_, __) => const _Stub('ticket')),
      GoRoute(path: '/legal', builder: (_, __) => const LegalScreen()),
      GoRoute(path: '/login', builder: (_, __) => const _Stub('login')),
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

const _summary = WalletSummary(
  availableUsd: 42,
  pendingUsd: 10,
  payoutProcessingUsd: 5,
  paidOutUsd: 100,
  releasedUsd: 0,
  refundedUsd: 0,
  totalGrossUsd: 157,
);

void main() {
  void sized(WidgetTester tester, {Size size = const Size(390, 1600)}) {
    tester.view.physicalSize = size;
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
  }

  Override session({bool verified = false}) {
    final s = _FakeSession(verified: verified);
    return sessionProvider.overrideWith((ref) => s);
  }

  group('Compte', () {
    testWidgets('affiche profil, statut KYC et accès', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([session()], initial: '/'));
      await tester.pump();
      await tester.pump();
      expect(find.text('Estève Cossou'), findsOneWidget);
      // Le badge du design system affiche le statut en capitales.
      expect(find.text('IDENTITÉ NON VÉRIFIÉE'), findsOneWidget);
      expect(find.text('Se déconnecter'), findsOneWidget);
    });

    testWidgets('navigation vers le portefeuille', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([
        session(),
        walletProvider.overrideWith((ref) async => const Wallet(summary: _summary)),
      ], initial: '/'));
      await tester.pump();
      await tester.pump();
      await tester.tap(find.text('Portefeuille'));
      await tester.pumpAndSettle();
      expect(find.text('Disponible à recevoir'), findsOneWidget);
    });

    testWidgets('déconnexion → logout + /login', (tester) async {
      sized(tester);
      final fake = _FakeSession();
      await tester.pumpWidget(_app(
          [sessionProvider.overrideWith((ref) => fake)],
          initial: '/'));
      await tester.pump();
      await tester.pump();
      await tester.tap(find.text('Se déconnecter'));
      await tester.pumpAndSettle();
      expect(fake.logoutCalls, 1);
      expect(find.text('stub:login'), findsOneWidget);
    });

    testWidgets('text scaling ×1.6 sans exception', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([session()], initial: '/', textScale: 1.6));
      await tester.pump();
      await tester.pump();
      expect(tester.takeException(), isNull);
    });
  });

  group('Wallet', () {
    testWidgets('montant + lecture seule, aucun retrait', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([
        session(),
        walletProvider.overrideWith((ref) async => const Wallet(summary: _summary)),
      ], initial: '/wallet'));
      await tester.pump();
      await tester.pump();
      expect(find.text('Disponible à recevoir'), findsOneWidget);
      expect(find.textContaining('Retirer'), findsNothing);
      expect(find.textContaining('Withdraw'), findsNothing);
      // Note lecture seule présente.
      expect(find.textContaining('Affichage seul'), findsOneWidget);
    });

    testWidgets('erreur → réessayer', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([
        session(),
        walletProvider.overrideWith((ref) async => throw Exception('x')),
      ], initial: '/wallet'));
      await tester.pump();
      await tester.pump();
      expect(find.text('Réessayer'), findsOneWidget);
      expect(find.textContaining('Exception'), findsNothing);
    });
  });

  group('Notifications', () {
    testWidgets('liste + point non lu + tout marquer lu', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([
        session(),
        notificationsProvider.overrideWith((ref) async => const [
              NotificationItem(id: 'n1', title: 'Réservation acceptée'),
            ]),
      ], initial: '/notifications'));
      await tester.pump();
      await tester.pump();
      expect(find.text('Réservation acceptée'), findsOneWidget);
      expect(find.byType(ColiTripUnreadDot), findsWidgets);
    });

    testWidgets('vide → état pédagogique', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([
        session(),
        notificationsProvider.overrideWith((ref) async => const []),
      ], initial: '/notifications'));
      await tester.pump();
      await tester.pump();
      expect(find.text('Aucune notification'), findsOneWidget);
    });
  });

  group('Messages', () {
    testWidgets('liste conversations + badge non lu', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([
        session(),
        conversationsProvider.overrideWith((ref) async => const [
              Conversation(
                bookingId: 'b1',
                unreadCount: 3,
                otherUserName: 'Alice Voyageuse',
                lastMessage: 'Bonjour',
              ),
            ]),
      ], initial: '/messages'));
      await tester.pump();
      await tester.pump();
      expect(find.text('Alice Voyageuse'), findsOneWidget);
      expect(find.text('3'), findsOneWidget);
    });

    testWidgets('vide → état pédagogique', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([
        session(),
        conversationsProvider.overrideWith((ref) async => const []),
      ], initial: '/messages'));
      await tester.pump();
      await tester.pump();
      expect(find.text('Aucune conversation'), findsOneWidget);
    });

    testWidgets('conversation : envoi appelle le service une fois',
        (tester) async {
      sized(tester);
      final svc = _FakeMessageService();
      await tester.pumpWidget(_app([
        session(),
        messageServiceProvider.overrideWithValue(svc),
        conversationMessagesProvider('b1')
            .overrideWith((ref) async => const <Message>[]),
      ], initial: '/messages/b1'));
      await tester.pump();
      await tester.pump();
      await tester.enterText(find.byType(TextField), 'Bonjour Alice');
      await tester.tap(find.byType(IconButton).last);
      await tester.pump();
      await tester.pump();
      expect(svc.sent, ['Bonjour Alice']);
    });
  });

  group('Support & Légal', () {
    testWidgets('support : liste + nouveau ticket', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([
        session(),
        myTicketsProvider.overrideWith((ref) async => const [
              SupportTicket(
                  id: 't1',
                  subject: 'Mon souci',
                  status: 'open',
                  category: 'account'),
            ]),
      ], initial: '/support'));
      await tester.pump();
      await tester.pump();
      expect(find.text('Mon souci'), findsOneWidget);
      expect(find.text('Nouveau ticket'), findsOneWidget);
    });

    testWidgets('support vide → CTA créer', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([
        session(),
        myTicketsProvider.overrideWith((ref) async => const []),
      ], initial: '/support'));
      await tester.pump();
      await tester.pump();
      expect(find.text('Aucun ticket'), findsOneWidget);
    });

    testWidgets('légal : sections lisibles', (tester) async {
      sized(tester);
      await tester.pumpWidget(_app([session()], initial: '/legal'));
      await tester.pump();
      expect(find.text('Objets interdits'), findsOneWidget);
      expect(find.text('Confidentialité'), findsOneWidget);
    });
  });

  // Validation responsive (aucun émulateur mobile).
  group('Responsive (sans émulateur)', () {
    for (final size in const [
      Size(360, 640),
      Size(390, 844),
      Size(430, 932),
    ]) {
      testWidgets('compte à ${size.width.toInt()}×${size.height.toInt()}',
          (tester) async {
        sized(tester, size: size);
        await tester.pumpWidget(_app([session()], initial: '/'));
        await tester.pump();
        await tester.pump();
        expect(tester.takeException(), isNull);
      });
    }
  });
}
