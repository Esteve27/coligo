import '../../core/network/api_client.dart';
import '../../shared/models/wallet.dart';

/// Service portefeuille — **lecture seule** (aucun paiement, retrait ou payout).
/// Endpoint existant : `GET /payments/me/wallet`.
class WalletService {
  WalletService(this._client);

  final ApiClient _client;

  Future<Wallet> getWallet() async {
    final data = await _client.get('/payments/me/wallet');
    return Wallet.fromJson(
      data is Map ? Map<String, dynamic>.from(data) : <String, dynamic>{},
    );
  }
}
