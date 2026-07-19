/// Trajet ColiGo (vue mobile). Parsing **tolérant** : le voyageur est projeté
/// sans email ni téléphone ; certains champs peuvent manquer.
class Trip {
  const Trip({
    required this.id,
    this.travelerId,
    this.travelerName,
    this.departureCountry,
    this.departureCity,
    this.arrivalCountry,
    this.arrivalCity,
    this.departureDate,
    this.arrivalDate,
    this.availableWeightKg,
    this.pricePerKgUsd,
    this.status,
    this.createdAt,
  });

  final String id;
  final String? travelerId;
  final String? travelerName;
  final String? departureCountry;
  final String? departureCity;
  final String? arrivalCountry;
  final String? arrivalCity;
  final DateTime? departureDate;
  final DateTime? arrivalDate;
  final double? availableWeightKg;
  final double? pricePerKgUsd;
  final String? status;
  final DateTime? createdAt;

  static double? _toDouble(dynamic v) {
    if (v is num) return v.toDouble();
    if (v is String) return double.tryParse(v);
    return null;
  }

  static DateTime? _toDate(dynamic v) {
    if (v == null) return null;
    return DateTime.tryParse(v.toString());
  }

  static String? _travelerName(dynamic traveler) {
    if (traveler is! Map) return null;
    final first = traveler['firstName']?.toString() ?? '';
    final last = traveler['lastName']?.toString() ?? '';
    final name = '$first $last'.trim();
    return name.isEmpty ? null : name;
  }

  factory Trip.fromJson(Map<String, dynamic> json) {
    return Trip(
      id: '${json['id']}',
      travelerId: json['travelerId']?.toString(),
      travelerName: _travelerName(json['traveler']),
      departureCountry: json['departureCountry']?.toString(),
      departureCity: json['departureCity']?.toString(),
      arrivalCountry: json['arrivalCountry']?.toString(),
      arrivalCity: json['arrivalCity']?.toString(),
      departureDate: _toDate(json['departureDate']),
      arrivalDate: _toDate(json['arrivalDate']),
      availableWeightKg: _toDouble(json['availableWeightKg']),
      pricePerKgUsd: _toDouble(json['pricePerKgUsd']),
      status: json['status']?.toString(),
      createdAt: _toDate(json['createdAt']),
    );
  }
}
