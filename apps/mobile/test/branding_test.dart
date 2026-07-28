// PHASE 89-B — Vérifie que le nom PUBLIC visible est bien « ColiTrip » et qu'il
// ne reste aucune marque « ColiGo » dans les libellés utilisateur (i18n).
// Le squelette technique (coligo_mobile, ColiGoTheme, com.coligo.app…) n'est
// PAS concerné par ce test : seul le texte visible est vérifié.

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:coligo_mobile/shared/i18n/app_strings.dart';

void main() {
  // AppStrings expose FR/EN via un BuildContext ; on instancie les deux locales.
  const fr = AppStrings(Locale('fr'));
  const en = AppStrings(Locale('en'));

  group('Marque visible = ColiTrip (FR & EN)', () {
    test('libellés de marque migrés vers ColiTrip', () {
      expect(fr.supportAgentLabel, 'Support ColiTrip');
      expect(en.supportAgentLabel, 'ColiTrip Support');
      expect(fr.coligoMember, 'Membre ColiTrip');
      expect(fr.loginTitle, contains('ColiTrip'));
      expect(en.loginTitle, contains('ColiTrip'));
      expect(fr.registerTitle, contains('ColiTrip'));
    });

    test('aucune marque « ColiGo » résiduelle dans ces libellés', () {
      for (final label in [
        fr.supportAgentLabel,
        en.supportAgentLabel,
        fr.coligoMember,
        fr.loginTitle,
        en.loginTitle,
        fr.registerTitle,
        fr.createAccount,
      ]) {
        expect(label.contains('ColiGo'), isFalse, reason: label);
      }
    });
  });
}
