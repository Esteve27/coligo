import 'parcel.dart';
import 'trip.dart';

/// Réservation ColiGo (vue mobile, lecture seule). Parsing **tolérant** : les
/// relations `parcel` / `trip` / `sender` / `traveler` peuvent manquer.
///
/// ⚠️ Aucune logique de paiement ici : les montants sont **affichés tels quels**
/// (recalculés côté backend), jamais recalculés côté mobile.
class Booking {
  const Booking({
    required this.id,
    this.status,
    this.paymentStatus,
    this.currency,
    this.priceUsd,
    this.travelerPayoutUsd,
    this.senderId,
    this.travelerId,
    this.senderName,
    this.travelerName,
    this.pickupCode,
    this.deliveryCode,
    this.parcel,
    this.trip,
    this.createdAt,
  });

  final String id;
  final String? status;
  final String? paymentStatus;
  final String? currency;
  final double? priceUsd;
  final double? travelerPayoutUsd;
  final String? senderId;
  final String? travelerId;
  final String? senderName;
  final String? travelerName;

  /// Codes de remise/livraison — renvoyés au participant par `GET /bookings/:id`.
  final String? pickupCode;
  final String? deliveryCode;

  final Parcel? parcel;
  final Trip? trip;
  final DateTime? createdAt;

  /// Référence courte lisible (8 premiers caractères de l'id).
  String get shortRef =>
      id.length >= 8 ? id.substring(0, 8).toUpperCase() : id.toUpperCase();

  static double? _toDouble(dynamic v) {
    if (v is num) return v.toDouble();
    if (v is String) return double.tryParse(v);
    return null;
  }

  static DateTime? _toDate(dynamic v) {
    if (v == null) return null;
    return DateTime.tryParse(v.toString());
  }

  static String? _name(dynamic user) {
    if (user is! Map) return null;
    final name =
        '${user['firstName'] ?? ''} ${user['lastName'] ?? ''}'.trim();
    return name.isEmpty ? null : name;
  }

  factory Booking.fromJson(Map<String, dynamic> json) {
    return Booking(
      id: '${json['id']}',
      status: json['status']?.toString(),
      paymentStatus: json['paymentStatus']?.toString(),
      currency: json['currency']?.toString(),
      priceUsd: _toDouble(json['priceUsd']),
      travelerPayoutUsd: _toDouble(json['travelerPayoutUsd']),
      senderId: json['senderId']?.toString(),
      travelerId: json['travelerId']?.toString(),
      senderName: _name(json['sender']),
      travelerName: _name(json['traveler']),
      pickupCode: json['pickupCode']?.toString(),
      deliveryCode: json['deliveryCode']?.toString(),
      parcel: json['parcel'] is Map
          ? Parcel.fromJson(Map<String, dynamic>.from(json['parcel'] as Map))
          : null,
      trip: json['trip'] is Map
          ? Trip.fromJson(Map<String, dynamic>.from(json['trip'] as Map))
          : null,
      createdAt: _toDate(json['createdAt']),
    );
  }
}
