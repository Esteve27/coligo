/// Notification ColiGo (`GET /notifications/me`). Parsing tolérant.
class NotificationItem {
  const NotificationItem({
    required this.id,
    this.title,
    this.message,
    this.type,
    this.status,
    this.createdAt,
  });

  final String id;
  final String? title;
  final String? message;
  final String? type;

  /// `unread` | `read` | `archived`.
  final String? status;
  final DateTime? createdAt;

  bool get isRead => status == 'read' || status == 'archived';

  factory NotificationItem.fromJson(Map<String, dynamic> json) {
    return NotificationItem(
      id: '${json['id']}',
      title: json['title']?.toString(),
      message: json['message']?.toString(),
      type: json['type']?.toString(),
      status: json['status']?.toString(),
      createdAt: DateTime.tryParse('${json['createdAt']}'),
    );
  }
}
