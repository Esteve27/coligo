/// Notification ColiGo (`GET /notifications/me`). Parsing **tolérant** : tout
/// champ peut manquer, `data` peut être absent/mal formé (jamais de crash).
class NotificationItem {
  const NotificationItem({
    required this.id,
    this.title,
    this.message,
    this.type,
    this.status,
    this.createdAt,
    this.data,
  });

  final String id;
  final String? title;
  final String? message;

  /// `booking` | `payment` | `payout` | `dispute` | `kyc` | `review` | `system`.
  final String? type;

  /// `unread` | `read` | `archived`.
  final String? status;
  final DateTime? createdAt;

  /// Métadonnées de navigation (`bookingId`, `kycId`, `ticketId`, `messageId`…).
  /// **Nullable et tolérant** : `null` si absent ou mal formé.
  final Map<String, dynamic>? data;

  bool get isRead => status == 'read' || status == 'archived';

  /// Lecture sûre d'une référence texte de [data] (jamais de cast fragile).
  String? ref(String key) {
    final value = data?[key];
    if (value == null) return null;
    final s = value.toString();
    return s.isEmpty ? null : s;
  }

  factory NotificationItem.fromJson(Map<String, dynamic> json) {
    final rawData = json['data'];
    return NotificationItem(
      id: '${json['id']}',
      title: json['title']?.toString(),
      message: json['message']?.toString(),
      type: json['type']?.toString(),
      status: json['status']?.toString(),
      createdAt: DateTime.tryParse('${json['createdAt']}'),
      data: rawData is Map ? Map<String, dynamic>.from(rawData) : null,
    );
  }
}
