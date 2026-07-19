import '../../core/network/api_client.dart';
import '../../shared/models/create_trip_request.dart';
import '../../shared/models/trip.dart';

/// Service trajets — appels API réels via [ApiClient].
///
/// Endpoints existants uniquement :
/// - `GET  /trips`  → liste **non scopée** (tous les trajets publiés) ;
/// - `POST /trips`  → création (201 si KYC vérifié, sinon **403 TRAVELER_KYC_REQUIRED**).
///
/// ⚠️ Pas d'endpoint « mes trajets » : filtrage par `travelerId` côté client.
class TripService {
  TripService(this._client);

  final ApiClient _client;

  Future<List<Trip>> list() async {
    final data = await _client.get('/trips');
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
