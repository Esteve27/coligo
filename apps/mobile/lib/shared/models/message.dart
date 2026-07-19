/// Message d'une conversation liée à une réservation. Champs sensibles jamais
/// exposés par le backend (aucune analyse IA, correspondant sans email/téléphone).
class Message {
  const Message({
    required this.id,
    this.bookingId,
    this.senderId,
    this.recipientId,
    this.content,
    this.isRead = false,
    this.senderName,
    this.createdAt,
  });

  final String id;
  final String? bookingId;
  final String? senderId;
  final String? recipientId;
  final String? content;
  final bool isRead;
  final String? senderName;
  final DateTime? createdAt;

  static DateTime? _toDate(dynamic v) {
    if (v == null) return null;
    return DateTime.tryParse(v.toString());
  }

  static String? _name(dynamic user) {
    if (user is! Map) return null;
    final name = '${user['firstName'] ?? ''} ${user['lastName'] ?? ''}'.trim();
    return name.isEmpty ? null : name;
  }

  /// `true` si ce message a été envoyé par [userId] (aligné à droite dans l'UI).
  bool isMine(String? userId) => userId != null && senderId == userId;

  factory Message.fromJson(Map<String, dynamic> json) {
    return Message(
      id: '${json['id']}',
      bookingId: json['bookingId']?.toString(),
      senderId: json['senderId']?.toString(),
      recipientId: json['recipientId']?.toString(),
      content: json['content']?.toString(),
      isRead: json['isRead'] == true,
      senderName: _name(json['sender']),
      createdAt: _toDate(json['createdAt']),
    );
  }
}
