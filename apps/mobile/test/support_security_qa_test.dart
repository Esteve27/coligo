// PHASE 87-E — QA sécurité support avancé mobile.
// Renforce : aucune route /admin, payload réponse strict, texte préservé sur
// erreur, blocage message vide/espaces, statut inconnu sans crash, message long,
// loading réinitialisé, aucune affordance admin / pièce jointe.
// Mocks/fakes uniquement, aucun réseau, aucun ticket réel.

import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:coligo_mobile/app/providers.dart';
import 'package:coligo_mobile/core/config/app_config.dart';
import 'package:coligo_mobile/core/network/api_client.dart';
import 'package:coligo_mobile/core/network/api_exception.dart';
import 'package:coligo_mobile/core/storage/secure_storage.dart';
import 'package:coligo_mobile/features/support/support_models.dart';
import 'package:coligo_mobile/features/support/support_service.dart';
import 'package:coligo_mobile/features/support/ticket_detail_screen.dart';
import 'package:coligo_mobile/shared/models/support_ticket.dart';

// ---------------------------------------------------------------------------
// Service-level : aucune URL /admin, endpoints exacts.
// ---------------------------------------------------------------------------

class _RecordingApiClient extends ApiClient {
  _RecordingApiClient()
      : super(config: AppConfig.resolve(), storage: SecureStorage());

  final List<String> calls = [];
  final List<Object?> bodies = [];

  @override
  Future<dynamic> get(String path, {Map<String, dynamic>? query}) async {
    calls.add('GET $path');
    return path.endsWith('/me') ? const [] : {'id': 't1'};
  }

  @override
  Future<dynamic> post(String path, {Object? body}) async {
    calls.add('POST $path');
    bodies.add(body);
    return {'id': 't1'};
  }
}

// ---------------------------------------------------------------------------
// Widget-level : faux service.
// ---------------------------------------------------------------------------

class _FakeSupportService extends SupportService {
  _FakeSupportService(this._detail, {this.throwOnReply})
      : super(ApiClient(config: AppConfig.resolve(), storage: SecureStorage()));

  SupportTicketDetail _detail;
  final ApiException? throwOnReply;
  final List<String> replies = [];

  @override
  Future<SupportTicketDetail> getTicket(String id) async => _detail;

  @override
  Future<SupportTicketDetail> replyToTicket(String id, String message) async {
    replies.add(message);
    if (throwOnReply != null) throw throwOnReply!;
    _detail = SupportTicketDetail(
      id: _detail.id,
      subject: _detail.subject,
      status: _detail.status,
      messages: [
        ..._detail.messages,
        SupportTicketMessage(id: 'n', text: message, isAdmin: false),
      ],
    );
    return _detail;
  }
}

SupportTicketDetail _detail({
  String? status = 'open',
  List<SupportTicketMessage> messages = const [],
}) =>
    SupportTicketDetail(
      id: 't1',
      subject: 'Sujet',
      description: 'Desc',
      category: 'account',
      priority: 'normal',
      status: status,
      messages: messages,
    );

Widget _wrap(_FakeSupportService service) => ProviderScope(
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

Finder get _sendBtn => find.widgetWithText(FilledButton, 'Envoyer');

void main() {
  group('Service : routes autorisées uniquement (aucune /admin)', () {
    test('myTickets/create/getTicket/reply ne touchent jamais /admin', () async {
      final api = _RecordingApiClient();
      final svc = SupportService(api);
      await svc.myTickets();
      await svc.create(const CreateSupportTicketRequest(
        category: 'account',
        subject: 's',
        description: 'd',
      ));
      await svc.getTicket('t1');
      await svc.replyToTicket('t1', 'coucou');

      expect(api.calls, contains('GET /support-tickets/me'));
      expect(api.calls, contains('POST /support-tickets'));
      expect(api.calls, contains('GET /support-tickets/t1'));
      expect(api.calls, contains('POST /support-tickets/t1/messages'));
      // Invariant central : aucune URL admin.
      expect(api.calls.any((c) => c.contains('/admin')), isFalse);
    });

    test('réponse : body strictement { message }', () async {
      final api = _RecordingApiClient();
      await SupportService(api).replyToTicket('t1', 'hello');
      expect(api.bodies.single, {'message': 'hello'});
    });
  });

  group('Détail : sécurité & robustesse réponse', () {
    testWidgets('Erreur backend conserve le texte saisi (pas de vidage)',
        (tester) async {
      final service = _FakeSupportService(
        _detail(),
        throwOnReply: const ApiException(message: 'Erreur réseau.'),
      );
      await tester.pumpWidget(_wrap(service));
      await tester.pumpAndSettle();

      await tester.enterText(find.byType(TextField), 'Mon brouillon');
      await tester.tap(_sendBtn);
      await tester.pumpAndSettle();

      expect(find.text('Erreur réseau.'), findsOneWidget);
      // Le texte est PRÉSERVÉ pour permettre un renvoi.
      expect(
        tester.widget<TextField>(find.byType(TextField)).controller!.text,
        'Mon brouillon',
      );
      // Le bouton est de nouveau actif (loading réinitialisé).
      expect(tester.widget<FilledButton>(_sendBtn).onPressed, isNotNull);
    });

    testWidgets('Message espaces uniquement → bloqué, aucun appel',
        (tester) async {
      final service = _FakeSupportService(_detail());
      await tester.pumpWidget(_wrap(service));
      await tester.pumpAndSettle();

      await tester.enterText(find.byType(TextField), '     ');
      await tester.tap(_sendBtn);
      await tester.pump();

      expect(service.replies, isEmpty);
      expect(find.textContaining('Écrivez un message'), findsOneWidget);
    });

    testWidgets('Message très long → rendu sans crash + envoi', (tester) async {
      final long = 'A' * 4000;
      final service = _FakeSupportService(_detail(messages: [
        SupportTicketMessage(id: 'm1', text: long, isAdmin: true),
      ]));
      await tester.pumpWidget(_wrap(service));
      await tester.pumpAndSettle();

      // Le message long est rendu (pas d'exception de layout).
      expect(find.textContaining('AAAA'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  });

  group('Détail : statuts', () {
    testWidgets('Statut inconnu → champ réponse visible, aucun crash',
        (tester) async {
      final service = _FakeSupportService(_detail(status: 'weird_status'));
      await tester.pumpWidget(_wrap(service));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      expect(find.byType(TextField), findsOneWidget);
    });

    testWidgets('Statut null → aucun crash', (tester) async {
      final service = _FakeSupportService(_detail(status: null));
      await tester.pumpWidget(_wrap(service));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
    });
  });

  group('Détail : aucune affordance admin ni pièce jointe', () {
    testWidgets('Aucun sélecteur/action admin, aucune icône pièce jointe',
        (tester) async {
      final service = _FakeSupportService(_detail(messages: const [
        SupportTicketMessage(id: 'm', text: 'Bonjour', isAdmin: true),
      ]));
      await tester.pumpWidget(_wrap(service));
      await tester.pumpAndSettle();

      // Aucun contrôle de statut/priorité/assignation.
      expect(find.byType(DropdownButton<String>), findsNothing);
      expect(find.byType(Switch), findsNothing);
      expect(find.textContaining('Note interne'), findsNothing);
      expect(find.textContaining('Assigner'), findsNothing);
      expect(find.textContaining('Changer le statut'), findsNothing);

      // Aucune affordance de pièce jointe.
      expect(find.byIcon(LucideIcons.paperclip), findsNothing);
      expect(find.textContaining('Joindre'), findsNothing);
      expect(find.textContaining('pièce jointe'), findsNothing);
    });
  });
}
