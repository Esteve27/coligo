/// Modèles du **détail** d'un ticket support (`GET /support-tickets/:id`).
///
/// Le backend renvoie au demandeur un ticket **sans note admin** et un fil
/// **sans notes internes** (`isInternalNote` filtré côté serveur). Par sécurité,
/// le parsing mobile **re-filtre** toute note interne éventuelle : une note
/// interne n'est jamais affichée à l'utilisateur.
///
/// ⚠️ Aucun champ « pièce jointe » (non supportées dans cette phase).
class SupportTicketMessage {
  const SupportTicketMessage({
    required this.id,
    this.text,
    this.isAdmin = false,
    this.createdAt,
    this.authorName,
  });

  final String id;
  final String? text;

  /// `true` si le message vient du support (admin). Sinon = message utilisateur.
  final bool isAdmin;
  final DateTime? createdAt;

  /// Nom affichable de l'expéditeur (`firstName lastName`), si fourni.
  final String? authorName;

  factory SupportTicketMessage.fromJson(Map<String, dynamic> json) {
    final sender = json['sender'];
    String? name;
    if (sender is Map) {
      final joined =
          '${sender['firstName'] ?? ''} ${sender['lastName'] ?? ''}'.trim();
      name = joined.isEmpty ? null : joined;
    }
    return SupportTicketMessage(
      id: '${json['id']}',
      // Le champ backend est `message` (jamais `content`/`body`).
      text: json['message']?.toString(),
      isAdmin: json['isAdmin'] == true,
      createdAt: DateTime.tryParse('${json['createdAt']}'),
      authorName: name,
    );
  }
}

/// Détail complet d'un ticket support + **fil de discussion**. Parsing tolérant :
/// tout champ peut manquer sans provoquer de crash.
class SupportTicketDetail {
  const SupportTicketDetail({
    required this.id,
    this.subject,
    this.description,
    this.category,
    this.priority,
    this.status,
    this.createdAt,
    this.updatedAt,
    this.messages = const [],
  });

  final String id;
  final String? subject;
  final String? description;
  final String? category;
  final String? priority;

  /// `open` | `in_progress` | `resolved` | `closed`.
  final String? status;
  final DateTime? createdAt;
  final DateTime? updatedAt;
  final List<SupportTicketMessage> messages;

  /// Seul un ticket **fermé** interdit la réponse utilisateur (contrat backend).
  /// Un ticket `resolved` accepte une réponse (qui le rouvre).
  bool get isClosed => (status ?? '').toLowerCase() == 'closed';

  factory SupportTicketDetail.fromJson(Map<String, dynamic> json) {
    final rawMessages = json['messages'];
    final messages = rawMessages is List
        ? rawMessages
            .whereType<Map>()
            .map((m) => Map<String, dynamic>.from(m))
            // Défense en profondeur : ne jamais afficher une note interne, même
            // si elle apparaissait par erreur dans la réponse.
            .where((m) => m['isInternalNote'] != true)
            .map(SupportTicketMessage.fromJson)
            .toList()
        : <SupportTicketMessage>[];

    return SupportTicketDetail(
      id: '${json['id']}',
      subject: json['subject']?.toString(),
      description: json['description']?.toString(),
      category: json['category']?.toString(),
      priority: json['priority']?.toString(),
      status: json['status']?.toString(),
      createdAt: DateTime.tryParse('${json['createdAt']}'),
      updatedAt: DateTime.tryParse('${json['updatedAt']}'),
      messages: messages,
    );
  }
}
