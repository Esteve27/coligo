import '../../core/network/api_client.dart';
import '../../shared/models/support_ticket.dart';

/// Service support. Endpoints existants :
/// - `GET  /support-tickets/me` → mes tickets ;
/// - `POST /support-tickets`    → création (201, `status: open`).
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
}
