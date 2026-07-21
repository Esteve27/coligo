// Tests du service KYC (upload multipart + submit) avec un faux ApiClient qui
// enregistre les appels — aucun réseau, aucun vrai document.

import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';

import 'package:coligo_mobile/core/config/app_config.dart';
import 'package:coligo_mobile/core/network/api_client.dart';
import 'package:coligo_mobile/core/network/api_exception.dart';
import 'package:coligo_mobile/core/storage/secure_storage.dart';
import 'package:coligo_mobile/features/kyc/kyc_models.dart';
import 'package:coligo_mobile/features/kyc/kyc_service.dart';

/// ApiClient de test : on redéfinit les verbes utilisés par KycService pour
/// enregistrer les appels et renvoyer des réponses factices. Le client réel
/// (Dio) n'est jamais sollicité.
class _RecordingApiClient extends ApiClient {
  _RecordingApiClient({this.throwOnUpload = false, this.throwOnSubmit = false})
      : super(config: AppConfig.resolve(), storage: SecureStorage());

  final bool throwOnUpload;
  final bool throwOnSubmit;
  final List<String> calls = [];
  Map<String, dynamic>? lastMultipartFields;
  Object? lastPostBody;

  @override
  Future<dynamic> postMultipart(
    String path, {
    required List<int> fileBytes,
    required String filename,
    Map<String, dynamic> fields = const {},
  }) async {
    calls.add('POST $path');
    lastMultipartFields = fields;
    if (throwOnUpload) {
      throw const ApiException(message: 'Échec de l’envoi du fichier.');
    }
    return {
      'fileId': 'file-${fields['kind']}',
      'kind': fields['kind'],
      'mimeType': 'image/jpeg',
      'sizeBytes': fileBytes.length,
    };
  }

  @override
  Future<dynamic> post(String path, {Object? body}) async {
    calls.add('POST $path');
    lastPostBody = body;
    if (throwOnSubmit) {
      throw const ApiException(
          message: 'Une vérification KYC est déjà en cours.');
    }
    return {'status': 'pending'};
  }
}

void main() {
  Uint8List sampleBytes() => Uint8List.fromList(List<int>.filled(16, 7));

  test('uploadFile poste /kyc/uploads avec le bon kind et renvoie un fileId',
      () async {
    final api = _RecordingApiClient();
    final res = await KycService(api).uploadFile(
      kind: KycFileKind.documentFront,
      bytes: sampleBytes(),
      filename: 'front.jpg',
    );

    expect(api.calls, contains('POST /kyc/uploads'));
    expect(api.lastMultipartFields?['kind'], 'document_front');
    expect(res.fileId, isNotEmpty);
  });

  test('submit poste /kyc/submit avec le contrat attendu', () async {
    final api = _RecordingApiClient();
    await KycService(api).submit(const SubmitKycRequest(
      documentType: KycDocumentType.passport,
      documentFrontFileId: 'front-1',
      selfieWithDocumentFileId: 'selfie-1',
    ));

    expect(api.calls, contains('POST /kyc/submit'));
    final body = api.lastPostBody! as Map<String, dynamic>;
    expect(body['documentType'], 'passport');
    expect(body['documentFrontFileId'], 'front-1');
    expect(body['selfieWithDocumentFileId'], 'selfie-1');
    // Champs absents non envoyés.
    expect(body.containsKey('documentBackFileId'), isFalse);
    expect(body.containsKey('documentNumber'), isFalse);
  });

  test('flux complet : uploads (front + selfie) PUIS submit, dans l’ordre',
      () async {
    final api = _RecordingApiClient();
    final svc = KycService(api);

    final front = await svc.uploadFile(
        kind: KycFileKind.documentFront,
        bytes: sampleBytes(),
        filename: 'front.jpg');
    final selfie = await svc.uploadFile(
        kind: KycFileKind.selfieWithDocument,
        bytes: sampleBytes(),
        filename: 'selfie.jpg');
    await svc.submit(SubmitKycRequest(
      documentType: KycDocumentType.nationalId,
      documentFrontFileId: front.fileId,
      selfieWithDocumentFileId: selfie.fileId,
    ));

    expect(api.calls,
        ['POST /kyc/uploads', 'POST /kyc/uploads', 'POST /kyc/submit']);
  });

  test('uploadFile propage une ApiException claire en cas d’échec', () {
    final api = _RecordingApiClient(throwOnUpload: true);
    expect(
      () => KycService(api).uploadFile(
        kind: KycFileKind.documentFront,
        bytes: sampleBytes(),
        filename: 'front.jpg',
      ),
      throwsA(isA<ApiException>()),
    );
  });

  test('submit propage une ApiException avec message clair (pas de brut)',
      () async {
    final api = _RecordingApiClient(throwOnSubmit: true);
    await expectLater(
      KycService(api).submit(const SubmitKycRequest(
        documentType: KycDocumentType.passport,
        documentFrontFileId: 'front-1',
        selfieWithDocumentFileId: 'selfie-1',
      )),
      throwsA(
        isA<ApiException>().having(
          (e) => e.message,
          'message',
          'Une vérification KYC est déjà en cours.',
        ),
      ),
    );
  });
}
