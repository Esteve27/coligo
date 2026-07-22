import '../../core/network/api_client.dart';
import '../../shared/models/notification_item.dart';

/// Service notifications. Endpoints existants :
/// - `GET   /notifications/me`              → mes notifications ;
/// - `GET   /notifications/me/unread-count` → compteur non lus (`{ unread }`) ;
/// - `PATCH /notifications/:id/read`        → marquer une notification comme lue ;
/// - `PATCH /notifications/me/read-all`     → tout marquer comme lu.
class NotificationService {
  NotificationService(this._client);

  final ApiClient _client;

  Future<List<NotificationItem>> list() async {
    final data = await _client.get('/notifications/me');
    if (data is! List) return const [];
    return data
        .whereType<Map>()
        .map((e) => NotificationItem.fromJson(Map<String, dynamic>.from(e)))
        .toList();
  }

  /// Nombre de notifications non lues. Réponse backend : `{ unread: N }`.
  /// Tolérant : renvoie `0` si le corps est inattendu.
  Future<int> getUnreadCount() async {
    final data = await _client.get('/notifications/me/unread-count');
    if (data is Map) {
      final raw = data['unread'];
      if (raw is num) return raw.toInt();
      if (raw is String) return int.tryParse(raw) ?? 0;
    }
    return 0;
  }

  Future<void> markAsRead(String id) async {
    await _client.patch('/notifications/$id/read');
  }

  Future<void> markAllAsRead() async {
    await _client.patch('/notifications/me/read-all');
  }
}
