// Tests de parsing du portefeuille (summary + transactions).

import 'package:flutter_test/flutter_test.dart';

import 'package:coligo_mobile/shared/models/wallet.dart';

void main() {
  group('Wallet.fromJson', () {
    test('parse le résumé et les transactions', () {
      final w = Wallet.fromJson({
        'currency': 'USD',
        'summary': {
          'availableUsd': 17.85,
          'pendingUsd': 0,
          'payoutProcessingUsd': 0,
          'paidOutUsd': 5,
          'releasedUsd': 22.85,
          'totalGrossUsd': 25.99,
          'totalTransactions': 2,
        },
        'transactions': [
          {
            'id': 'pay-1',
            'amountUsd': 25.99,
            'travelerPayoutUsd': 17.85,
            'status': 'paid',
            'currency': 'USD',
            'createdAt': '2026-07-19T10:00:00.000Z',
          },
        ],
      });

      expect(w.summary.availableUsd, 17.85);
      expect(w.summary.paidOutUsd, 5);
      expect(w.summary.releasedUsd, 22.85);
      expect(w.summary.totalTransactions, 2);
      expect(w.transactions, hasLength(1));
      expect(w.transactions.first.amountUsd, 25.99);
      expect(w.transactions.first.status, 'paid');
    });

    test('tolère un portefeuille vide (défauts à zéro)', () {
      final w = Wallet.fromJson({});
      expect(w.summary.availableUsd, 0);
      expect(w.summary.currency, 'USD');
      expect(w.transactions, isEmpty);
    });
  });
}
