import '../../core/network/api_client.dart';
import '../../shared/models/booking.dart';

/// Service réservations — appels API réels via [ApiClient].
///
/// Endpoints existants uniquement (aucun paiement dans cette phase) :
/// - `GET  /bookings`      → **scopé** au compte (sender OU traveler) ;
/// - `GET  /bookings/:id`  → détail (participant) ;
/// - `POST /bookings`      → création `{ parcelId, tripId }` (l'expéditeur du
///   colis uniquement ; montants **recalculés côté backend**).
class BookingService {
  BookingService(this._client);

  final ApiClient _client;

  Future<List<Booking>> list() async {
    final data = await _client.get('/bookings');
    if (data is! List) return const [];
    return data
        .whereType<Map>()
        .map((e) => Booking.fromJson(Map<String, dynamic>.from(e)))
        .toList();
  }

  Future<Booking> getOne(String id) async {
    final data = await _client.get('/bookings/$id');
    return Booking.fromJson(
      data is Map ? Map<String, dynamic>.from(data) : <String, dynamic>{},
    );
  }

  /// Crée une réservation. On n'envoie **que** `parcelId` + `tripId` ; le backend
  /// calcule les montants et refuse si les règles (propriété, capacité, statut)
  /// ne sont pas respectées.
  Future<Booking> create({
    required String parcelId,
    required String tripId,
  }) async {
    final data = await _client.post(
      '/bookings',
      body: {'parcelId': parcelId, 'tripId': tripId},
    );
    return Booking.fromJson(
      data is Map ? Map<String, dynamic>.from(data) : <String, dynamic>{},
    );
  }
}
