import 'booking.dart';

/// Conversation = une réservation + son dernier message + compteur non lus.
/// Renvoyée par `GET /messaging/conversations`.
class Conversation {
  const Conversation({
    required this.bookingId,
    this.booking,
    this.lastMessage,
    this.lastMessageAt,
    this.unreadCount = 0,
    this.otherUserName,
  });

  final String bookingId;
  final Booking? booking;
  final String? lastMessage;
  final DateTime? lastMessageAt;
  final int unreadCount;
  final String? otherUserName;

  static DateTime? _toDate(dynamic v) {
    if (v == null) return null;
    return DateTime.tryParse(v.toString());
  }

  static String? _name(dynamic user) {
    if (user is! Map) return null;
    final name = '${user['firstName'] ?? ''} ${user['lastName'] ?? ''}'.trim();
    return name.isEmpty ? null : name;
  }

  factory Conversation.fromJson(Map<String, dynamic> json) {
    final last = json['lastMessage'];
    return Conversation(
      bookingId: '${json['bookingId']}',
      booking: json['booking'] is Map
          ? Booking.fromJson(Map<String, dynamic>.from(json['booking'] as Map))
          : null,
      lastMessage: (last is Map ? last['content'] : null)?.toString(),
      lastMessageAt: _toDate(json['updatedAt']),
      unreadCount:
          json['unreadCount'] is num ? (json['unreadCount'] as num).toInt() : 0,
      otherUserName: _name(json['otherUser']),
    );
  }
}
