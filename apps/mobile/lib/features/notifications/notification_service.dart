import '../../core/network/api_client.dart';
import '../../shared/models/notification_item.dart';

/// Service notifications. Endpoints existants :
/// - `GET   /notifications/me`          → mes notifications ;
/// - `PATCH /notifications/:id/read`    → marquer une notification comme lue ;
/// - `PATCH /notifications/me/read-all` → tout marquer comme lu.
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

  Future<void> markAsRead(String id) async {
    await _client.patch('/notifications/$id/read');
  }

  Future<void> markAllAsRead() async {
    await _client.patch('/notifications/me/read-all');
  }
}
