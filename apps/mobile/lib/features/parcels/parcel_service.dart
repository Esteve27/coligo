import '../../core/network/api_client.dart';
import '../../shared/models/create_parcel_request.dart';
import '../../shared/models/parcel.dart';

/// Service colis — appels API réels via [ApiClient] (token géré par l'intercepteur).
///
/// Endpoints existants uniquement :
/// - `GET  /parcels`  → liste **non scopée** (tous les colis) ;
/// - `POST /parcels`  → création (201).
///
/// ⚠️ Il n'existe pas d'endpoint « mes colis » : le filtrage par propriétaire
/// se fait côté client à partir de `senderId`.
class ParcelService {
  ParcelService(this._client);

  final ApiClient _client;

  Future<List<Parcel>> list() async {
    final data = await _client.get('/parcels');
    if (data is! List) return const [];
    return data
        .whereType<Map>()
        .map((e) => Parcel.fromJson(Map<String, dynamic>.from(e)))
        .toList();
  }

  Future<Parcel> create(CreateParcelRequest request) async {
    final data = await _client.post('/parcels', body: request.toJson());
    return Parcel.fromJson(
      data is Map ? Map<String, dynamic>.from(data) : <String, dynamic>{},
    );
  }
}
