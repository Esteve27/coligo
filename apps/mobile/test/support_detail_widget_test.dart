// Tests widget du support avancé mobile : détail ticket, fil (labels user/admin),
// réponse, statut fermé, double-tap, erreurs, et navigation liste → détail.
// Service et providers injectés, aucun réseau.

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
import 'package:coligo_mobile/features/support/support_models.dart';
import 'package:coligo_mobile/features/support/support_screen.dart';
import 'package:coligo_mobile/features/support/support_service.dart';
import 'package:coligo_mobile/features/support/ticket_detail_screen.dart';
import 'package:coligo_mobile/shared/models/support_ticket.dart';

/// Service factice : `getTicket` renvoie un détail mutable ; `replyToTicket`
/// enregistre l'appel et (sauf erreur) ajoute le message au fil.
class _FakeSupportService extends SupportService {
  _FakeSupportService(this._detail, {this.throwOnReply, this.tickets = const []})
      : super(ApiClient(config: AppConfig.resolve(), storage: SecureStorage()));

  SupportTicketDetail _detail;
  final ApiException? throwOnReply;
  final List<SupportTicket> tickets;
  final List<String> replies = [];

  @override
  Future<List<SupportTicket>> myTickets() async => tickets;

  @override
  Future<SupportTicketDetail> getTicket(String id) async => _detail;

  @override
  Future<SupportTicketDetail> replyToTicket(String id, String message) async {
    replies.add(message);
    if (throwOnReply != null) throw throwOnReply!;
    _detail = SupportTicketDetail(
      id: _detail.id,
      subject: _detail.subject,
      description: _detail.description,
      category: _detail.category,
      priority: _detail.priority,
      status: _detail.status,
      messages: [
        ..._detail.messages,
        SupportTicketMessage(id: 'new', text: message, isAdmin: false),
      ],
    );
    return _detail;
  }
}

SupportTicketDetail _detail({
  String status = 'in_progress',
  List<SupportTicketMessage> messages = const [],
}) =>
    SupportTicketDetail(
      id: 't1',
      subject: 'Problème de paiement',
      description: 'Le paiement a échoué.',
      category: 'payment',
      priority: 'high',
      status: status,
      messages: messages,
    );

Widget _wrapDetail(_FakeSupportService service) => ProviderScope(
      overrides: [supportServiceProvider.overrideWithValue(service)],
      child: const MaterialApp(
        locale: Locale('fr'),
        supportedLocales: [Locale('fr'), Locale('en')],
        localizationsDelegates: [
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
        home: TicketDetailScreen(ticketId: 't1'),
      ),
    );

void main() {
  testWidgets('Détail affiche sujet, description, catégorie/priorité, statut',
      (tester) async {
    await tester.pumpWidget(_wrapDetail(_FakeSupportService(_detail())));
    await tester.pumpAndSettle();

    expect(find.text('Problème de paiement'), findsOneWidget);
    expect(find.text('Le paiement a échoué.'), findsOneWidget);
    expect(find.textContaining('high'), findsOneWidget); // priorité
  });

  testWidgets('Fil : messages user et admin avec labels différents',
      (tester) async {
    await tester.pumpWidget(_wrapDetail(_FakeSupportService(_detail(messages: [
      const SupportTicketMessage(id: 'm1', text: 'Question', isAdmin: false),
      const SupportTicketMessage(id: 'm2', text: 'Réponse', isAdmin: true),
    ]))));
    await tester.pumpAndSettle();

    expect(find.text('Support ColiTrip'), findsOneWidget);
    expect(find.text('Vous'), findsOneWidget);
    expect(find.text('Question'), findsOneWidget);
    expect(find.text('Réponse'), findsOneWidget);
  });

  testWidgets('Champ réponse visible quand ticket ouvert', (tester) async {
    await tester.pumpWidget(_wrapDetail(_FakeSupportService(_detail())));
    await tester.pumpAndSettle();
    expect(find.byType(TextField), findsOneWidget);
    // Aucun sélecteur admin (statut/priorité).
    expect(find.byType(DropdownButton<String>), findsNothing);
  });

  testWidgets('Ticket fermé → pas de champ réponse, notice affichée',
      (tester) async {
    await tester
        .pumpWidget(_wrapDetail(_FakeSupportService(_detail(status: 'closed'))));
    await tester.pumpAndSettle();
    expect(find.byType(TextField), findsNothing);
    expect(find.textContaining('fermé'), findsWidgets);
  });

  testWidgets('Ticket résolu → réponse toujours possible (rouvre côté backend)',
      (tester) async {
    await tester.pumpWidget(
        _wrapDetail(_FakeSupportService(_detail(status: 'resolved'))));
    await tester.pumpAndSettle();
    expect(find.byType(TextField), findsOneWidget);
  });

  testWidgets('Message vide bloque l’envoi', (tester) async {
    final service = _FakeSupportService(_detail());
    await tester.pumpWidget(_wrapDetail(service));
    await tester.pumpAndSettle();

    await tester.tap(find.widgetWithText(FilledButton, 'Envoyer'));
    await tester.pump();
    expect(service.replies, isEmpty);
    expect(find.textContaining('Écrivez un message'), findsOneWidget);
  });

  testWidgets('Réponse valide → appel unique, champ vidé, fil rafraîchi',
      (tester) async {
    final service = _FakeSupportService(_detail());
    await tester.pumpWidget(_wrapDetail(service));
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextField), 'Merci pour votre aide');
    await tester.tap(find.widgetWithText(FilledButton, 'Envoyer'));
    await tester.pumpAndSettle();

    expect(service.replies, ['Merci pour votre aide']);
    expect(find.text('Réponse envoyée.'), findsOneWidget);
    // Le champ est vidé.
    expect(
      tester.widget<TextField>(find.byType(TextField)).controller!.text,
      isEmpty,
    );
    // Le nouveau message apparaît dans le fil.
    expect(find.text('Merci pour votre aide'), findsOneWidget);
  });

  testWidgets('Double tap Envoyer → un seul appel', (tester) async {
    final service = _FakeSupportService(_detail());
    await tester.pumpWidget(_wrapDetail(service));
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextField), 'Bonjour');
    final send = find.widgetWithText(FilledButton, 'Envoyer');
    await tester.tap(send);
    await tester.tap(send, warnIfMissed: false);
    await tester.pumpAndSettle();

    expect(service.replies, ['Bonjour']);
  });

  testWidgets('Erreur backend → message clair, pas de crash', (tester) async {
    final service = _FakeSupportService(
      _detail(),
      throwOnReply: const ApiException(message: 'Ce ticket est fermé.'),
    );
    await tester.pumpWidget(_wrapDetail(service));
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextField), 'Salut');
    await tester.tap(find.widgetWithText(FilledButton, 'Envoyer'));
    await tester.pumpAndSettle();

    expect(find.text('Ce ticket est fermé.'), findsOneWidget);
  });

  testWidgets('Navigation : tap sur un ticket ouvre le détail', (tester) async {
    final service = _FakeSupportService(
      _detail(),
      tickets: const [
        SupportTicket(
            id: 't1', subject: 'Problème de paiement', status: 'in_progress'),
      ],
    );

    final router = GoRouter(
      initialLocation: '/support',
      routes: [
        GoRoute(path: '/support', builder: (_, __) => const SupportScreen()),
        GoRoute(
          path: '/support/:id',
          builder: (_, state) =>
              TicketDetailScreen(ticketId: state.pathParameters['id']!),
        ),
        GoRoute(
            path: '/support/new',
            builder: (_, __) => const Scaffold(body: Text('new'))),
      ],
    );

    await tester.pumpWidget(ProviderScope(
      overrides: [supportServiceProvider.overrideWithValue(service)],
      child: MaterialApp.router(
        routerConfig: router,
        locale: const Locale('fr'),
        supportedLocales: const [Locale('fr'), Locale('en')],
        localizationsDelegates: const [
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
      ),
    ));
    await tester.pumpAndSettle();

    // Sur la liste : le ticket est présent.
    expect(find.text('Problème de paiement'), findsOneWidget);
    await tester.tap(find.text('Problème de paiement'));
    await tester.pumpAndSettle();

    // Sur le détail : description visible (écran détail ouvert).
    expect(find.text('Le paiement a échoué.'), findsOneWidget);
    expect(find.byType(TicketDetailScreen), findsOneWidget);
  });
}
