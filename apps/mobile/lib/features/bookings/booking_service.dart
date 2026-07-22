import '../../core/network/api_client.dart';
import '../../shared/models/booking.dart';

/// Service réservations — appels API réels via [ApiClient].
///
/// Endpoints existants uniquement (aucun endpoint inventé, aucun paiement
/// libéré côté mobile — `release-payment` reste **admin only**) :
/// - `GET   /bookings`                     → **scopé** au compte (sender OU traveler) ;
/// - `GET   /bookings/:id`                 → détail (participant) ;
/// - `POST  /bookings`                     → création `{ parcelId, tripId }` ;
/// - `PATCH /bookings/:id`                 → `{ status: 'in_transit' }` (voyageur,
///   **jamais** `paymentStatus` depuis le mobile) ;
/// - `PATCH /bookings/:id/confirm-pickup`  → `{ code }` (voyageur) ;
/// - `PATCH /bookings/:id/confirm-delivery`→ `{ code }` (voyageur) ;
/// - `PATCH /bookings/:id/cancel`          → annuler (participant) ;
/// - `PATCH /bookings/:id/cancel-with-refund` → annuler + rembourser (payé).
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

  /// Voyageur : confirme la **prise en charge** avec le code de remise.
  /// `PATCH /bookings/:id/confirm-pickup` `{ code }`. Le code n'est **jamais
  /// journalisé**. Renvoie la réservation mise à jour (fallback `GET /:id`).
  Future<Booking> confirmPickup(String bookingId, String code) async {
    final data = await _client
        .patch('/bookings/$bookingId/confirm-pickup', body: {'code': code});
    return _bookingFrom(data, bookingId);
  }

  /// Voyageur : confirme la **livraison** avec le code de livraison.
  /// `PATCH /bookings/:id/confirm-delivery` `{ code }`. Code non journalisé.
  Future<Booking> confirmDelivery(String bookingId, String code) async {
    final data = await _client
        .patch('/bookings/$bookingId/confirm-delivery', body: {'code': code});
    return _bookingFrom(data, bookingId);
  }

  /// Voyageur : passe la réservation **en transit** (`picked_up → in_transit`).
  /// `PATCH /bookings/:id` avec **uniquement** `{ status: 'in_transit' }` — le
  /// mobile **n'envoie jamais** `paymentStatus`. Les règles rôle/statut/paiement
  /// restent appliquées côté backend. Fallback `GET /:id` si besoin.
  Future<Booking> markInTransit(String bookingId) async {
    final data = await _client
        .patch('/bookings/$bookingId', body: {'status': 'in_transit'});
    return _bookingFrom(data, bookingId);
  }

  /// Participant : annule une réservation non payée. `PATCH /bookings/:id/cancel`.
  Future<Booking> cancelBooking(String bookingId) async {
    final data = await _client.patch('/bookings/$bookingId/cancel');
    return _bookingFrom(data, bookingId);
  }

  /// Participant : annule une réservation **payée** et déclenche le remboursement
  /// backend. `PATCH /bookings/:id/cancel-with-refund`.
  Future<Booking> cancelBookingWithRefund(String bookingId) async {
    final data = await _client.patch('/bookings/$bookingId/cancel-with-refund');
    return _bookingFrom(data, bookingId);
  }

  /// Réservation renvoyée par l'action, ou rafraîchie via `GET /:id` si le
  /// backend ne renvoie pas d'objet exploitable. Aucune donnée sensible loggée.
  Future<Booking> _bookingFrom(dynamic data, String bookingId) async {
    if (data is Map && data['id'] != null) {
      return Booking.fromJson(Map<String, dynamic>.from(data));
    }
    return getOne(bookingId);
  }
}
