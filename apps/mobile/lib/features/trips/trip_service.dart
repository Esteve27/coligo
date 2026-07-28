import '../../core/network/api_client.dart';
import '../../shared/models/create_trip_request.dart';
import '../../shared/models/trip.dart';

/// Service trajets — appels API réels via [ApiClient].
///
/// Endpoints :
/// - `GET  /trips`       → marketplace (trajets réservables, filtrés backend) ;
/// - `GET  /trips/mine`  → « Mes trajets » (TOUS les trajets du compte,
///   réservés/terminés/expirés inclus) ;
/// - `POST /trips`       → création (201 si KYC vérifié, sinon **403 TRAVELER_KYC_REQUIRED**).
class TripService {
  TripService(this._client);

  final ApiClient _client;

  /// Marketplace : trajets réservables (filtrés côté backend). Utilisé pour la
  /// vue « voyageurs des autres comptes ».
  Future<List<Trip>> list() async {
    final data = await _client.get('/trips');
    if (data is! List) return const [];
    return data
        .whereType<Map>()
        .map((e) => Trip.fromJson(Map<String, dynamic>.from(e)))
        .toList();
  }

  /// « Mes trajets » : tous les trajets du compte courant, quel que soit leur
  /// statut ou leur visibilité marketplace.
  Future<List<Trip>> listMine() async {
    final data = await _client.get('/trips/mine');
    if (data is! List) return const [];
    return data
        .whereType<Map>()
        .map((e) => Trip.fromJson(Map<String, dynamic>.from(e)))
        .toList();
  }

  Future<Trip> create(CreateTripRequest request) async {
    final data = await _client.post('/trips', body: request.toJson());
    return Trip.fromJson(
      data is Map ? Map<String, dynamic>.from(data) : <String, dynamic>{},
    );
  }
}
