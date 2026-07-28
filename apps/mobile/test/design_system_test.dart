// Tests du design system ColiTrip « Ligne claire » (PHASE 91-A3).
//
// Couvre : chargement du thème, présence des tokens, boutons (normal / loading
// / disabled), champs (normal / erreur / disabled), badge sémantique, états
// vide & erreur, ligne de trajet, timeline, montant, OTP, et smoke-test de la
// galerie interne. Aucun réseau, aucune dépendance métier.

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:coligo_mobile/shared/design_system/colitrip_design_system.dart';
import 'package:coligo_mobile/shared/design_system/gallery/colitrip_gallery.dart';

Future<void> _pump(WidgetTester tester, Widget child) {
  return tester.pumpWidget(
    MaterialApp(
      theme: ColiTripTheme.light,
      home: Scaffold(body: Center(child: child)),
    ),
  );
}

void main() {
  group('Thème', () {
    test('ColiTripTheme.light expose Material 3 et le bleu de marque', () {
      final theme = ColiTripTheme.light;
      expect(theme.useMaterial3, isTrue);
      expect(theme.colorScheme.brightness, Brightness.light);
      expect(theme.colorScheme.primary, ColiTripColors.brandPrimary);
      expect(theme.scaffoldBackgroundColor, ColiTripColors.appBackground);
    });

    test('le cyan est la couleur secondaire (progression), pas la primaire', () {
      final scheme = ColiTripTheme.lightScheme;
      expect(scheme.secondary, ColiTripColors.progressCyan);
      expect(scheme.primary, isNot(ColiTripColors.progressCyan));
    });
  });

  group('Tokens', () {
    test('espacement 4-pt cohérent', () {
      expect(ColiTripSpacing.s4, 4);
      expect(ColiTripSpacing.s16, 16);
      expect(ColiTripSpacing.screenHMargin, ColiTripSpacing.s16);
    });

    test('rayons différenciés et cible tactile minimale', () {
      expect(ColiTripRadius.pill, greaterThan(ColiTripRadius.card));
      expect(ColiTripControlSizes.touchMin, greaterThanOrEqualTo(48));
    });

    test('les tonalités fournissent une paire forte/douce', () {
      expect(ColiTripTone.success.strong, ColiTripColors.success);
      expect(ColiTripTone.success.soft, ColiTripColors.successSoft);
    });
  });

  group('Boutons', () {
    testWidgets('primaire : affiche le libellé et déclenche onPressed',
        (tester) async {
      var tapped = false;
      await _pump(
        tester,
        ColiTripPrimaryButton(label: 'Payer', onPressed: () => tapped = true),
      );
      expect(find.text('Payer'), findsOneWidget);
      await tester.tap(find.text('Payer'));
      expect(tapped, isTrue);
    });

    testWidgets('loading : masque le libellé et montre un indicateur',
        (tester) async {
      await _pump(
        tester,
        const ColiTripPrimaryButton(
            label: 'Payer', onPressed: null, loading: true),
      );
      expect(find.text('Payer'), findsNothing);
      expect(find.byType(CircularProgressIndicator), findsOneWidget);
    });

    testWidgets('disabled : onPressed null => bouton inactif', (tester) async {
      await _pump(
        tester,
        const ColiTripPrimaryButton(label: 'Payer', onPressed: null),
      );
      final button = tester.widget<FilledButton>(find.byType(FilledButton));
      expect(button.onPressed, isNull);
    });
  });

  group('Champs', () {
    testWidgets('erreur : affiche le message', (tester) async {
      await _pump(
        tester,
        const ColiTripTextField(label: 'Email', errorText: 'Email invalide'),
      );
      expect(find.text('Email invalide'), findsOneWidget);
    });

    testWidgets('disabled : champ non éditable', (tester) async {
      await _pump(
        tester,
        const ColiTripTextField(label: 'Nom', enabled: false),
      );
      final field = tester.widget<TextField>(find.byType(TextField));
      expect(field.enabled, isFalse);
    });
  });

  group('Badges & états', () {
    testWidgets('badge : libellé en capitales, tonalité appliquée',
        (tester) async {
      await _pump(
        tester,
        const ColiTripStatusBadge(label: 'Payé', tone: ColiTripTone.success),
      );
      expect(find.text('PAYÉ'), findsOneWidget);
    });

    testWidgets('état vide : titre + action', (tester) async {
      var acted = false;
      await _pump(
        tester,
        ColiTripEmptyState(
          icon: Icons.inbox_outlined,
          title: 'Aucune réservation',
          actionLabel: 'Explorer',
          onAction: () => acted = true,
        ),
      );
      expect(find.text('Aucune réservation'), findsOneWidget);
      await tester.tap(find.text('Explorer'));
      expect(acted, isTrue);
    });

    testWidgets('état erreur : bouton réessayer', (tester) async {
      var retried = false;
      await _pump(
        tester,
        ColiTripErrorState(title: 'Oups', onRetry: () => retried = true),
      );
      await tester.tap(find.text('Réessayer'));
      expect(retried, isTrue);
    });
  });

  group('Trajet & timeline', () {
    testWidgets('ligne de trajet : affiche départ et arrivée', (tester) async {
      await _pump(
        tester,
        const ColiTripRouteLine(
          points: [
            ColiTripRoutePoint(label: 'Paris'),
            ColiTripRoutePoint(label: 'Cotonou'),
          ],
        ),
      );
      expect(find.text('Paris'), findsOneWidget);
      expect(find.text('Cotonou'), findsOneWidget);
    });

    testWidgets('timeline : affiche les étapes', (tester) async {
      await _pump(
        tester,
        const ColiTripTimeline(
          steps: [
            ColiTripTimelineStep(
                title: 'Confirmée', state: ColiTripNodeState.done),
            ColiTripTimelineStep(title: 'Livraison'),
          ],
        ),
      );
      expect(find.text('Confirmée'), findsOneWidget);
      expect(find.text('Livraison'), findsOneWidget);
    });
  });

  group('Montant & OTP', () {
    testWidgets('montant : valeur + devise, masquage', (tester) async {
      await _pump(tester, const ColiTripAmount(value: '42,50'));
      expect(find.text('42,50 €'), findsOneWidget);

      await _pump(tester, const ColiTripAmount(value: '42,50', obscured: true));
      expect(find.text('42,50 €'), findsNothing);
    });

    testWidgets('OTP : affiche chaque chiffre, masquage par paramètre',
        (tester) async {
      await _pump(tester, const ColiTripOtpDisplay(code: '482913'));
      expect(find.text('4'), findsOneWidget);
      expect(find.text('9'), findsOneWidget);

      await _pump(tester, const ColiTripOtpDisplay(code: '482913', obscured: true));
      expect(find.text('4'), findsNothing);
    });
  });

  group('Galerie', () {
    testWidgets('la galerie interne se construit sans erreur', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(home: ColiTripGalleryScreen()),
      );
      await tester.pump();
      expect(find.text('Design system'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  });
}
