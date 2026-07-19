/// Dossier KYC courant (`GET /kyc/me`). Le backend renvoie le dossier le plus
/// récent **ou `null`** (aucun dossier) → [KycStatusModel.fromJson] tolère un
/// corps vide.
class KycStatusModel {
  const KycStatusModel({
    this.status,
    this.documentType,
    this.rejectionReason,
    this.reviewedAt,
    this.createdAt,
  });

  /// `pending` | `under_review` | `approved` | `rejected` | `null` (aucun dossier).
  final String? status;
  final String? documentType;
  final String? rejectionReason;
  final DateTime? reviewedAt;
  final DateTime? createdAt;

  bool get hasSubmission => status != null && status!.isNotEmpty;

  factory KycStatusModel.fromJson(Map<String, dynamic> json) {
    return KycStatusModel(
      status: json['status']?.toString(),
      documentType: json['documentType']?.toString(),
      rejectionReason: json['rejectionReason']?.toString(),
      reviewedAt: DateTime.tryParse('${json['reviewedAt']}'),
      createdAt: DateTime.tryParse('${json['createdAt']}'),
    );
  }
}
