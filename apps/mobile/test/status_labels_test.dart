// Tests des libellés de statut i18n (sans BuildContext : AppStrings prend une
// Locale). Couvre le correctif PHASE 71 (paiements requires_action / cancelled).

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:coligo_mobile/shared/i18n/app_strings.dart';

void main() {
  const fr = AppStrings(Locale('fr'));
  const en = AppStrings(Locale('en'));

  group('statusLabel (colis / trajets / réservations)', () {
    test('mappe les statuts courants en français', () {
      expect(fr.statusLabel('published'), 'Publié');
      expect(fr.statusLabel('pending'), 'En attente');
      expect(fr.statusLabel('accepted'), 'Acceptée');
      expect(fr.statusLabel('in_transit'), 'En transit');
      expect(fr.statusLabel('delivered'), 'Livré');
    });

    test('renvoie la valeur brute pour un statut inconnu, — si vide', () {
      expect(fr.statusLabel('weird'), 'weird');
      expect(fr.statusLabel(null), '—');
      expect(fr.statusLabel(''), '—');
    });
  });

  group('paymentStatusLabel', () {
    test('couvre tous les statuts de paiement backend', () {
      expect(fr.paymentStatusLabel('unpaid'), 'Non payé');
      expect(fr.paymentStatusLabel('paid'), 'Payé');
      expect(fr.paymentStatusLabel('released'), 'Versé');
      expect(fr.paymentStatusLabel('refunded'), 'Remboursé');
      expect(fr.paymentStatusLabel('failed'), 'Échec du paiement');
      // Correctif PHASE 71 : plus de snake_case brut affiché.
      expect(fr.paymentStatusLabel('requires_action'), 'Action requise');
      expect(fr.paymentStatusLabel('cancelled'), 'Annulé');
      expect(en.paymentStatusLabel('requires_action'), 'Action required');
    });
  });

  group('supportStatusLabel', () {
    test('mappe les statuts de ticket', () {
      expect(fr.supportStatusLabel('open'), 'Ouvert');
      expect(fr.supportStatusLabel('in_progress'), 'En cours');
      expect(fr.supportStatusLabel('resolved'), 'Résolu');
    });
  });
}
