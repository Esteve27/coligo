import 'dart:typed_data';

import '../../core/network/api_client.dart';
import '../../core/network/api_exception.dart';
import '../../shared/models/kyc_status.dart';
import 'kyc_models.dart';

/// Service KYC mobile — **statut + upload natif**, aligné strictement sur le
/// contrat backend existant :
/// - `GET /kyc/me` (statut, dossier le plus récent ou `null`)
/// - `POST /kyc/uploads` (multipart : `file` + `kind`) → fileId
/// - `POST /kyc/submit` (dossier à partir des fileId)
///
/// Aucune validation KYC n'est simulée : seul l'admin approuve/rejette.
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

  /// Envoie un fichier (`POST /kyc/uploads`) et renvoie le fileId opaque.
  /// Les octets ne sont ni journalisés ni conservés côté app.
  Future<KycUploadResult> uploadFile({
    required KycFileKind kind,
    required Uint8List bytes,
    required String filename,
  }) async {
    final data = await _client.postMultipart(
      '/kyc/uploads',
      fileBytes: bytes,
      filename: filename,
      fields: {'kind': kind.wire},
    );
    if (data is Map) {
      return KycUploadResult.fromJson(Map<String, dynamic>.from(data));
    }
    throw const ApiException(message: 'Réponse d’upload invalide.');
  }

  /// Crée le dossier KYC (`POST /kyc/submit`) à partir des fileId uploadés.
  Future<void> submit(SubmitKycRequest request) async {
    await _client.post('/kyc/submit', body: request.toJson());
  }
}
