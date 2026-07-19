/// Ticket de support (`GET /support-tickets/me`). Parsing tolérant.
class SupportTicket {
  const SupportTicket({
    required this.id,
    this.subject,
    this.category,
    this.status,
    this.priority,
    this.createdAt,
  });

  final String id;
  final String? subject;
  final String? category;

  /// `open` | `in_progress` | `resolved` | `closed`.
  final String? status;
  final String? priority;
  final DateTime? createdAt;

  factory SupportTicket.fromJson(Map<String, dynamic> json) {
    return SupportTicket(
      id: '${json['id']}',
      subject: json['subject']?.toString(),
      category: json['category']?.toString(),
      status: json['status']?.toString(),
      priority: json['priority']?.toString(),
      createdAt: DateTime.tryParse('${json['createdAt']}'),
    );
  }
}

/// Requête de création de ticket (`POST /support-tickets`). ⚠️ Whitelist stricte :
/// n'envoyer que ces champs.
class CreateSupportTicketRequest {
  const CreateSupportTicketRequest({
    required this.category,
    required this.subject,
    required this.description,
    this.priority,
  });

  final String category;
  final String subject;
  final String description;
  final String? priority;

  Map<String, dynamic> toJson() => {
        'category': category,
        'subject': subject,
        'description': description,
        if (priority != null) 'priority': priority,
      };
}
