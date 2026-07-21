// Tests widget du KYC mobile : rendu des statuts (approved / pending / rejected)
// et blocage de la soumission si recto ou selfie absent. Faux service / statut
// injecté, aucun vrai document, aucun réseau.

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:coligo_mobile/app/providers.dart';
import 'package:coligo_mobile/core/config/app_config.dart';
import 'package:coligo_mobile/core/network/api_client.dart';
import 'package:coligo_mobile/core/storage/secure_storage.dart';
import 'package:coligo_mobile/features/kyc/kyc_models.dart';
import 'package:coligo_mobile/features/kyc/kyc_screen.dart';
import 'package:coligo_mobile/features/kyc/kyc_service.dart';
import 'package:coligo_mobile/features/kyc/kyc_submit_screen.dart';
import 'package:coligo_mobile/shared/models/kyc_status.dart';

const _secureStorageChannel =
    MethodChannel('plugins.it_nomads.com/flutter_secure_storage');

/// Faux service KYC : enregistre si `submit` est appelé (pour l'écran de soumission).
class _FakeKycService extends KycService {
  _FakeKycService()
      : super(ApiClient(config: AppConfig.resolve(), storage: SecureStorage()));

  bool submitCalled = false;

  @override
  Future<KycStatusModel> getStatus() async => const KycStatusModel();

  @override
  Future<KycUploadResult> uploadFile({
    required KycFileKind kind,
    required Uint8List bytes,
    required String filename,
  }) async =>
      const KycUploadResult(fileId: 'fake');

  @override
  Future<void> submit(SubmitKycRequest request) async {
    submitCalled = true;
  }
}

Widget _wrap(Widget home, List<Override> overrides) => ProviderScope(
      overrides: overrides,
      child: MaterialApp(
        locale: const Locale('fr'),
        supportedLocales: const [Locale('fr'), Locale('en')],
        localizationsDelegates: const [
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
        home: home,
      ),
    );

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(_secureStorageChannel, (call) async {
      if (call.method == 'readAll') return <String, String>{};
      return null;
    });
  });

  tearDown(() {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(_secureStorageChannel, null);
  });

  // Grande surface : la ListView construit tous ses enfants (boutons en bas
  // inclus) → les assertions de présence/absence sont fiables.
  void tall(WidgetTester tester) {
    tester.view.physicalSize = const Size(1200, 3600);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
  }

  Future<void> settle(WidgetTester tester) async {
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 50));
  }

  List<Override> statusOverride(KycStatusModel model) =>
      [kycStatusProvider.overrideWith((ref) => model)];

  testWidgets('KYC approuvé affiche l’état validé, sans bouton de soumission',
      (tester) async {
    tall(tester);
    await tester.pumpWidget(_wrap(
      const KycScreen(),
      statusOverride(const KycStatusModel(status: 'approved')),
    ));
    await settle(tester);

    expect(find.text('Identité vérifiée'), findsWidgets);
    expect(find.text('Commencer la vérification'), findsNothing);
  });

  testWidgets('KYC en attente affiche l’état en cours (pas de re-soumission)',
      (tester) async {
    tall(tester);
    await tester.pumpWidget(_wrap(
      const KycScreen(),
      statusOverride(const KycStatusModel(status: 'pending')),
    ));
    await settle(tester);

    expect(find.text('En attente de vérification'), findsWidgets);
    expect(find.text('Commencer la vérification'), findsNothing);
  });

  testWidgets('KYC rejeté affiche la raison + bouton de re-soumission',
      (tester) async {
    tall(tester);
    await tester.pumpWidget(_wrap(
      const KycScreen(),
      statusOverride(KycStatusModel(
        status: 'rejected',
        rejectionReason: 'Document trop flou.',
        createdAt: DateTime(2026, 1, 1),
      )),
    ));
    await settle(tester);

    expect(find.textContaining('Document trop flou'), findsOneWidget);
    expect(find.text('Commencer la vérification'), findsOneWidget);
  });

  testWidgets('Soumission bloquée si recto/selfie absent (submit non appelé)',
      (tester) async {
    tall(tester);
    final fake = _FakeKycService();
    await tester.pumpWidget(_wrap(
      const KycSubmitScreen(),
      [kycServiceProvider.overrideWithValue(fake)],
    ));
    await settle(tester);

    final submitBtn = find.text('Soumettre ma vérification');
    expect(submitBtn, findsOneWidget);

    await tester.tap(submitBtn);
    await tester.pump();

    expect(find.textContaining('Ajoutez le recto'), findsOneWidget);
    expect(fake.submitCalled, isFalse);
  });
}
