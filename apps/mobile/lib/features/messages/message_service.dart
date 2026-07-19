import '../../core/network/api_client.dart';
import '../../shared/models/conversation.dart';
import '../../shared/models/message.dart';

/// Service messagerie — appels API réels via [ApiClient].
///
/// Endpoints existants uniquement :
/// - `GET  /messaging/conversations`               → conversations (1 par réservation) ;
/// - `GET  /messaging/bookings/:id/messages`        → `{ booking, otherUser, messages }`
///   (marque aussi les messages reçus comme **lus** côté serveur) ;
/// - `POST /messaging/bookings/:id/messages { content }` → envoi (201).
class MessageService {
  MessageService(this._client);

  final ApiClient _client;

  Future<List<Conversation>> conversations() async {
    final data = await _client.get('/messaging/conversations');
    if (data is! List) return const [];
    return data
        .whereType<Map>()
        .map((e) => Conversation.fromJson(Map<String, dynamic>.from(e)))
        .toList();
  }

  /// Messages d'une réservation (ordre chronologique). Ouvre = marque lu serveur.
  Future<List<Message>> messages(String bookingId) async {
    final data = await _client.get('/messaging/bookings/$bookingId/messages');
    final raw = (data is Map ? data['messages'] : data);
    if (raw is! List) return const [];
    return raw
        .whereType<Map>()
        .map((e) => Message.fromJson(Map<String, dynamic>.from(e)))
        .toList();
  }

  Future<Message> send({
    required String bookingId,
    required String content,
  }) async {
    final data = await _client.post(
      '/messaging/bookings/$bookingId/messages',
      body: {'content': content},
    );
    return Message.fromJson(
      data is Map ? Map<String, dynamic>.from(data) : <String, dynamic>{},
    );
  }
}
