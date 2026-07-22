// Tests service + modèles du support avancé mobile : détail ticket + fil +
// réponse utilisateur. Faux ApiClient, aucun réseau, aucun contenu loggé.

import 'package:flutter_test/flutter_test.dart';

import 'package:coligo_mobile/core/config/app_config.dart';
import 'package:coligo_mobile/core/network/api_client.dart';
import 'package:coligo_mobile/core/network/api_exception.dart';
import 'package:coligo_mobile/core/storage/secure_storage.dart';
import 'package:coligo_mobile/features/support/support_models.dart';
import 'package:coligo_mobile/features/support/support_service.dart';

class _FakeApiClient extends ApiClient {
  _FakeApiClient({this.getResponse, this.postResponse, this.postThrows})
      : super(config: AppConfig.resolve(), storage: SecureStorage());

  final Object? getResponse;
  final Object? postResponse;
  final ApiException? postThrows;

  final List<String> calls = [];
  final List<Object?> bodies = [];

  @override
  Future<dynamic> get(String path, {Map<String, dynamic>? query}) async {
    calls.add('GET $path');
    return getResponse;
  }

  @override
  Future<dynamic> post(String path, {Object? body}) async {
    calls.add('POST $path');
    bodies.add(body);
    if (postThrows != null) throw postThrows!;
    return postResponse;
  }
}

Map<String, dynamic> _ticketJson({List<Map<String, dynamic>>? messages}) => {
      'id': 't1',
      'subject': 'Problème de paiement',
      'description': 'Le paiement a échoué.',
      'category': 'payment',
      'priority': 'high',
      'status': 'in_progress',
      'createdAt': '2026-07-20T10:00:00.000Z',
      'updatedAt': '2026-07-21T09:00:00.000Z',
      if (messages != null) 'messages': messages,
    };

void main() {
  group('SupportService.getTicket', () {
    test('appelle GET /support-tickets/:id et parse le détail', () async {
      final api = _FakeApiClient(getResponse: _ticketJson(messages: [
        {'id': 'm1', 'message': 'Bonjour', 'isAdmin': false},
      ]));
      final t = await SupportService(api).getTicket('t1');
      expect(api.calls, contains('GET /support-tickets/t1'));
      expect(t.id, 't1');
      expect(t.subject, 'Problème de paiement');
      expect(t.description, 'Le paiement a échoué.');
      expect(t.status, 'in_progress');
      expect(t.messages.length, 1);
      expect(t.messages.first.text, 'Bonjour');
    });
  });

  group('SupportService.replyToTicket', () {
    test('appelle POST /support-tickets/:id/messages avec { message }',
        () async {
      final api = _FakeApiClient(postResponse: _ticketJson(messages: [
        {'id': 'm1', 'message': 'Ma réponse', 'isAdmin': false},
      ]));
      final t = await SupportService(api).replyToTicket('t1', 'Ma réponse');
      expect(api.calls, contains('POST /support-tickets/t1/messages'));
      expect(api.bodies.single, {'message': 'Ma réponse'});
      expect(t.id, 't1');
    });

    test('n’envoie JAMAIS isAdmin/isInternalNote/status/priority/adminNote',
        () async {
      final api = _FakeApiClient(postResponse: {'id': 't1'});
      await SupportService(api).replyToTicket('t1', 'Coucou');
      final body = api.bodies.single as Map;
      expect(body.keys, ['message']);
      for (final forbidden in [
        'isAdmin',
        'isInternalNote',
        'status',
        'priority',
        'adminNote',
      ]) {
        expect(body.containsKey(forbidden), isFalse, reason: forbidden);
      }
    });

    test('réponse sans ticket exploitable → fallback GET /:id', () async {
      final api = _FakeApiClient(
        postResponse: null,
        getResponse: _ticketJson(),
      );
      final t = await SupportService(api).replyToTicket('t1', 'x');
      expect(api.calls, contains('POST /support-tickets/t1/messages'));
      expect(api.calls, contains('GET /support-tickets/t1'));
      expect(t.id, 't1');
    });

    test('erreur backend (ticket fermé) → ApiException propagée', () async {
      final api = _FakeApiClient(
        postThrows: const ApiException(message: 'Ce ticket est fermé.'),
      );
      expect(
        () => SupportService(api).replyToTicket('t1', 'x'),
        throwsA(isA<ApiException>()),
      );
    });
  });

  group('SupportTicketDetail.fromJson (parsing tolérant)', () {
    test('messages user + admin parsés, auteur reconstruit', () {
      final t = SupportTicketDetail.fromJson(_ticketJson(messages: [
        {
          'id': 'm1',
          'message': 'Question user',
          'isAdmin': false,
          'sender': {'firstName': 'Ada', 'lastName': 'Lovelace'},
        },
        {
          'id': 'm2',
          'message': 'Réponse support',
          'isAdmin': true,
          'sender': {'firstName': 'Support', 'lastName': 'ColiGo'},
        },
      ]));
      expect(t.messages.length, 2);
      expect(t.messages[0].isAdmin, isFalse);
      expect(t.messages[0].authorName, 'Ada Lovelace');
      expect(t.messages[1].isAdmin, isTrue);
    });

    test('note interne filtrée (jamais exposée)', () {
      final t = SupportTicketDetail.fromJson(_ticketJson(messages: [
        {'id': 'm1', 'message': 'Public', 'isAdmin': true},
        {
          'id': 'm2',
          'message': 'NOTE INTERNE SECRETE',
          'isAdmin': true,
          'isInternalNote': true,
        },
      ]));
      expect(t.messages.length, 1);
      expect(t.messages.single.text, 'Public');
      expect(
        t.messages.any((m) => m.text == 'NOTE INTERNE SECRETE'),
        isFalse,
      );
    });

    test('sans messages → liste vide (aucun crash)', () {
      final t = SupportTicketDetail.fromJson(_ticketJson());
      expect(t.messages, isEmpty);
    });

    test('messages non-liste → liste vide (aucun crash)', () {
      final t = SupportTicketDetail.fromJson({'id': 't1', 'messages': 'oops'});
      expect(t.messages, isEmpty);
    });

    test('champs absents/null → aucun crash', () {
      final t = SupportTicketDetail.fromJson(const {});
      expect(t.subject, isNull);
      expect(t.status, isNull);
      expect(t.isClosed, isFalse);
      expect(t.messages, isEmpty);
    });

    test('isClosed vrai seulement pour status closed', () {
      expect(SupportTicketDetail.fromJson({'id': 't', 'status': 'closed'}).isClosed,
          isTrue);
      expect(
          SupportTicketDetail.fromJson({'id': 't', 'status': 'resolved'})
              .isClosed,
          isFalse);
      expect(SupportTicketDetail.fromJson({'id': 't', 'status': 'open'}).isClosed,
          isFalse);
    });
  });
}
