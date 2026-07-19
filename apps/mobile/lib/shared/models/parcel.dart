/// Colis ColiGo (vue mobile). Parsing **tolérant** : tout champ peut manquer
/// (le backend projette certains champs selon le propriétaire).
class Parcel {
  const Parcel({
    required this.id,
    this.senderId,
    this.title,
    this.category,
    this.description,
    this.weightKg,
    this.declaredValueLocal,
    this.declaredValueCurrency,
    this.departureCountry,
    this.departureCity,
    this.arrivalCountry,
    this.arrivalCity,
    this.status,
    this.createdAt,
  });

  final String id;
  final String? senderId;
  final String? title;
  final String? category;
  final String? description;
  final double? weightKg;
  final double? declaredValueLocal;
  final String? declaredValueCurrency;
  final String? departureCountry;
  final String? departureCity;
  final String? arrivalCountry;
  final String? arrivalCity;
  final String? status;
  final DateTime? createdAt;

  bool get hasRoute =>
      (departureCity ?? departureCountry) != null &&
      (arrivalCity ?? arrivalCountry) != null;

  static double? _toDouble(dynamic v) {
    if (v is num) return v.toDouble();
    if (v is String) return double.tryParse(v);
    return null;
  }

  static DateTime? _toDate(dynamic v) {
    if (v == null) return null;
    return DateTime.tryParse(v.toString());
  }

  factory Parcel.fromJson(Map<String, dynamic> json) {
    return Parcel(
      id: '${json['id']}',
      senderId: json['senderId']?.toString(),
      title: json['title']?.toString(),
      category: json['category']?.toString(),
      description: json['description']?.toString(),
      weightKg: _toDouble(json['weightKg']),
      declaredValueLocal: _toDouble(json['declaredValueLocal']),
      declaredValueCurrency: json['declaredValueCurrency']?.toString(),
      departureCountry: json['departureCountry']?.toString(),
      departureCity: json['departureCity']?.toString(),
      arrivalCountry: json['arrivalCountry']?.toString(),
      arrivalCity: json['arrivalCity']?.toString(),
      status: json['status']?.toString(),
      createdAt: _toDate(json['createdAt']),
    );
  }
}
