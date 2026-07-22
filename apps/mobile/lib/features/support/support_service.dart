import '../../core/network/api_client.dart';
import '../../shared/models/support_ticket.dart';
import 'support_models.dart';

/// Service support. Endpoints existants **uniquement** (aucune route `/admin`,
/// jamais de note interne / statut / priorité envoyés depuis le mobile) :
/// - `GET  /support-tickets/me`          → mes tickets (liste) ;
/// - `POST /support-tickets`             → création (201, `status: open`) ;
/// - `GET  /support-tickets/:id`         → détail + fil de discussion ;
/// - `POST /support-tickets/:id/messages`→ réponse utilisateur `{ message }`.
class SupportService {
  SupportService(this._client);

  final ApiClient _client;

  Future<List<SupportTicket>> myTickets() async {
    final data = await _client.get('/support-tickets/me');
    if (data is! List) return const [];
    return data
        .whereType<Map>()
        .map((e) => SupportTicket.fromJson(Map<String, dynamic>.from(e)))
        .toList();
  }

  Future<SupportTicket> create(CreateSupportTicketRequest request) async {
    final data = await _client.post('/support-tickets', body: request.toJson());
    return SupportTicket.fromJson(
      data is Map ? Map<String, dynamic>.from(data) : <String, dynamic>{},
    );
  }

  /// Détail d'un ticket + fil de discussion (`GET /support-tickets/:id`).
  /// Réservé au propriétaire côté backend (403 sinon).
  Future<SupportTicketDetail> getTicket(String id) async {
    final data = await _client.get('/support-tickets/$id');
    return SupportTicketDetail.fromJson(
      data is Map ? Map<String, dynamic>.from(data) : <String, dynamic>{},
    );
  }

  /// Réponse **utilisateur** à un ticket (`POST /support-tickets/:id/messages`).
  /// **N'envoie QUE `{ message }`** — jamais `isAdmin`, `isInternalNote`,
  /// `status`, `priority` ou `adminNote`. Le contenu du message n'est pas loggé.
  /// Renvoie le ticket mis à jour (fallback `GET /:id`).
  Future<SupportTicketDetail> replyToTicket(String id, String message) async {
    final data = await _client
        .post('/support-tickets/$id/messages', body: {'message': message});
    if (data is Map && data['id'] != null) {
      return SupportTicketDetail.fromJson(Map<String, dynamic>.from(data));
    }
    return getTicket(id);
  }
}
