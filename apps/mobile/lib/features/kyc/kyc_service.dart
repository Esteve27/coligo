import '../../core/network/api_client.dart';
import '../../shared/models/kyc_status.dart';

/// Service KYC — **statut en lecture** dans cette phase.
/// Endpoint existant : `GET /kyc/me` (renvoie le dossier le plus récent ou `null`).
///
/// La soumission de pièces (`POST /kyc/uploads` multipart + `POST /kyc/submit`)
/// n'est **pas** implémentée ici : elle exige un sélecteur de fichiers et un
/// envoi multipart sécurisé (hors périmètre « pas d'upload complexe »).
class KycService {
  KycService(this._client);

  final ApiClient _client;

  /// Statut KYC courant. Corps vide / `null` ⇒ aucun dossier soumis.
  Future<KycStatusModel> getStatus() async {
    final data = await _client.get('/kyc/me');
    if (data is Map && data.isNotEmpty) {
      return KycStatusModel.fromJson(Map<String, dynamic>.from(data));
    }
    return const KycStatusModel();
  }
}
