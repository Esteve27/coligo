// Smoke test du scaffold ColiGo.
//
// On mocke le canal `flutter_secure_storage` : sans token stocké, la
// restauration de session aboutit à l'état « non authentifié » et le routeur
// affiche l'écran de connexion. Le but ici est de vérifier que l'application
// démarre et construit son arbre de widgets sans exception.

import 'package:flutter/services.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:coligo_mobile/app/coligo_app.dart';

const _secureStorageChannel =
    MethodChannel('plugins.it_nore/flutter_secure_storage');

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    // Aucune donnée stockée : lecture -> null, écriture -> no-op.
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(_secureStorageChannel, (call) async {
      switch (call.method) {
        case 'readAll':
          return <String, String>{};
        case 'read':
          return null;
        default:
          return null;
      }
    });
  });

  tearDown(() {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(_secureStorageChannel, null);
  });

  testWidgets('ColiGoApp démarre et construit un MaterialApp',
      (WidgetTester tester) async {
    await tester.pumpWidget(const ProviderScope(child: ColiGoApp()));
    // Un frame pour laisser la restauration de session (mockée) se résoudre.
    // On n'utilise pas `pumpAndSettle` : l'écran de démarrage affiche un
    // indicateur de progression animé en continu, qui ne « settle » jamais.
    await tester.pump(const Duration(milliseconds: 100));

    expect(find.byType(MaterialApp), findsOneWidget);
  });
}
