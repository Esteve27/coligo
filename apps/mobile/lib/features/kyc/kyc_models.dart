/// Modèles de l'upload KYC natif — **alignés strictement** sur le contrat
/// backend existant (aucun endpoint ni champ inventé) :
/// - `POST /kyc/uploads` (multipart : `file` + `kind`) → [KycUploadResult]
/// - `POST /kyc/submit` ([SubmitKycRequest])
library;

/// Type de fichier attendu par `POST /kyc/uploads` (champ `kind`).
enum KycFileKind {
  documentFront('document_front'),
  documentBack('document_back'),
  selfieWithDocument('selfie_with_document');

  const KycFileKind(this.wire);

  /// Valeur exacte envoyée au backend.
  final String wire;
}

/// Type de document d'identité (`SubmitKycDto.documentType`).
enum KycDocumentType {
  passport('passport'),
  nationalId('national_id'),
  driverLicense('driver_license'),
  residencePermit('residence_permit');

  const KycDocumentType(this.wire);

  final String wire;
}

/// Réponse de `POST /kyc/uploads` : identifiant opaque + métadonnées. Aucun
/// chemin ni URL n'est renvoyé par le backend.
class KycUploadResult {
  const KycUploadResult({
    required this.fileId,
    this.kind,
    this.mimeType,
    this.sizeBytes,
  });

  final String fileId;
  final String? kind;
  final String? mimeType;
  final int? sizeBytes;

  factory KycUploadResult.fromJson(Map<String, dynamic> json) {
    final size = json['sizeBytes'];
    return KycUploadResult(
      fileId: '${json['fileId']}',
      kind: json['kind']?.toString(),
      mimeType: json['mimeType']?.toString(),
      sizeBytes: size is num ? size.toInt() : null,
    );
  }
}

/// Corps de `POST /kyc/submit`. Les `*FileId` proviennent des uploads.
class SubmitKycRequest {
  const SubmitKycRequest({
    required this.documentType,
    required this.documentFrontFileId,
    required this.selfieWithDocumentFileId,
    this.documentBackFileId,
    this.documentNumber,
    this.documentCountry,
    this.documentExpirationDate,
  });

  final KycDocumentType documentType;
  final String documentFrontFileId;
  final String selfieWithDocumentFileId;
  final String? documentBackFileId;
  final String? documentNumber;
  final String? documentCountry;

  /// Date ISO `yyyy-MM-dd` (facultative).
  final String? documentExpirationDate;

  Map<String, dynamic> toJson() {
    String? clean(String? v) => (v != null && v.trim().isNotEmpty) ? v.trim() : null;
    return {
      'documentType': documentType.wire,
      'documentFrontFileId': documentFrontFileId,
      'selfieWithDocumentFileId': selfieWithDocumentFileId,
      if (documentBackFileId != null) 'documentBackFileId': documentBackFileId,
      if (clean(documentNumber) != null) 'documentNumber': clean(documentNumber),
      if (clean(documentCountry) != null)
        'documentCountry': clean(documentCountry),
      if (clean(documentExpirationDate) != null)
        'documentExpirationDate': clean(documentExpirationDate),
    };
  }
}
