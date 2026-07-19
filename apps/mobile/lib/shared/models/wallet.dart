/// Portefeuille voyageur ColiGo (lecture seule). Miroir de
/// `GET /payments/me/wallet` → `{ currency, summary, transactions }`.
///
/// ⚠️ Aucun calcul financier côté mobile : on **affiche** les montants tels que
/// renvoyés. `releasedUsd` est un **cumul historique** — jamais présenté comme
/// un solde disponible (règle produit du contrat API).
class Wallet {
  const Wallet({required this.summary, this.transactions = const []});

  final WalletSummary summary;
  final List<WalletTransaction> transactions;

  factory Wallet.fromJson(Map<String, dynamic> json) {
    final summary = json['summary'];
    final txns = json['transactions'];
    return Wallet(
      summary: WalletSummary.fromJson(
        summary is Map ? Map<String, dynamic>.from(summary) : const {},
        currency: json['currency']?.toString() ?? 'USD',
      ),
      transactions: txns is List
          ? txns
              .whereType<Map>()
              .map((e) => WalletTransaction.fromJson(Map<String, dynamic>.from(e)))
              .toList()
          : const [],
    );
  }
}

class WalletSummary {
  const WalletSummary({
    this.currency = 'USD',
    this.availableUsd = 0,
    this.pendingUsd = 0,
    this.payoutProcessingUsd = 0,
    this.paidOutUsd = 0,
    this.releasedUsd = 0,
    this.refundedUsd = 0,
    this.totalGrossUsd = 0,
    this.totalTransactions = 0,
  });

  /// Net encore à recevoir (affichable comme solde).
  final double availableUsd;

  /// Sous séquestre (payé, non encore libéré).
  final double pendingUsd;

  /// Virement en cours.
  final double payoutProcessingUsd;

  /// Déjà versé.
  final double paidOutUsd;

  /// Cumul historique brut (⚠️ pas un solde).
  final double releasedUsd;

  final double refundedUsd;
  final double totalGrossUsd;
  final int totalTransactions;
  final String currency;

  static double _d(dynamic v) {
    if (v is num) return v.toDouble();
    if (v is String) return double.tryParse(v) ?? 0;
    return 0;
  }

  factory WalletSummary.fromJson(Map<String, dynamic> json,
      {String currency = 'USD'}) {
    return WalletSummary(
      currency: currency,
      availableUsd: _d(json['availableUsd']),
      pendingUsd: _d(json['pendingUsd']),
      payoutProcessingUsd: _d(json['payoutProcessingUsd']),
      paidOutUsd: _d(json['paidOutUsd']),
      releasedUsd: _d(json['releasedUsd']),
      refundedUsd: _d(json['refundedUsd']),
      totalGrossUsd: _d(json['totalGrossUsd']),
      totalTransactions: json['totalTransactions'] is num
          ? (json['totalTransactions'] as num).toInt()
          : 0,
    );
  }
}

class WalletTransaction {
  const WalletTransaction({
    required this.id,
    this.amountUsd,
    this.travelerPayoutUsd,
    this.status,
    this.currency,
    this.createdAt,
  });

  final String id;
  final double? amountUsd;
  final double? travelerPayoutUsd;
  final String? status;
  final String? currency;
  final DateTime? createdAt;

  static double? _d(dynamic v) {
    if (v is num) return v.toDouble();
    if (v is String) return double.tryParse(v);
    return null;
  }

  factory WalletTransaction.fromJson(Map<String, dynamic> json) {
    return WalletTransaction(
      id: '${json['id']}',
      amountUsd: _d(json['amountUsd']),
      travelerPayoutUsd: _d(json['travelerPayoutUsd']),
      status: json['status']?.toString(),
      currency: json['currency']?.toString(),
      createdAt: DateTime.tryParse('${json['createdAt']}'),
    );
  }
}
