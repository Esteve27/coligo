import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/providers.dart';
import '../../core/network/api_client.dart';

/// Résultat de `POST /payments/create-checkout-session`.
///
/// Réponse backend : `{ payment, checkout: { sessionId, url } | null, paid }`.
/// - [paid] vrai ⇒ réservation déjà payée (pas de checkout à ouvrir) ;
/// - sinon [url] est l'URL Stripe Checkout hébergée à ouvrir.
class CheckoutSession {
  const CheckoutSession({this.url, this.sessionId, this.paid = false});

  final String? url;
  final String? sessionId;
  final bool paid;
}

/// Résultat de `POST /payments/confirm-checkout-session`.
/// Réponse backend : `{ paid, payment, bookingId, paymentStatus, message }`.
class PaymentConfirmation {
  const PaymentConfirmation({this.paid = false, this.bookingId, this.message});

  final bool paid;
  final String? bookingId;
  final String? message;
}

/// Service paiement mobile — **Stripe Checkout hébergé** via le contrat backend
/// existant. Aucune donnée de carte n'est manipulée côté app (Stripe gère la
/// saisie) ; aucune clé Stripe n'est embarquée ; aucun montant n'est calculé
/// côté client (le serveur reste la source de vérité).
class PaymentService {
  PaymentService(this._client);

  final ApiClient _client;

  /// Crée une session Stripe Checkout pour une réservation (plateforme mobile).
  /// Corps strict `{ bookingId, platform: 'mobile' }` (ValidationPipe backend
  /// = whitelist stricte).
  Future<CheckoutSession> createCheckoutSession(String bookingId) async {
    final data = await _client.post(
      '/payments/create-checkout-session',
      body: {'bookingId': bookingId, 'platform': 'mobile'},
    );
    final map = data is Map ? Map<String, dynamic>.from(data) : const {};
    final paid = map['paid'] == true;
    final checkout = map['checkout'];
    if (checkout is Map) {
      return CheckoutSession(
        url: checkout['url']?.toString(),
        sessionId: checkout['sessionId']?.toString(),
        paid: paid,
      );
    }
    return CheckoutSession(paid: paid);
  }

  /// Confirme un paiement au retour du deep link (`sessionId` extrait de
  /// `coligo://payment/success?session_id=...`). Le **webhook signé reste la
  /// source de vérité** ; ceci ne fait que rafraîchir l'état côté client.
  Future<PaymentConfirmation> confirmCheckoutSession(String sessionId) async {
    final data = await _client.post(
      '/payments/confirm-checkout-session',
      body: {'sessionId': sessionId},
    );
    final map = data is Map ? Map<String, dynamic>.from(data) : const {};
    return PaymentConfirmation(
      paid: map['paid'] == true,
      bookingId: map['bookingId']?.toString(),
      message: map['message']?.toString(),
    );
  }
}

/// Provider du service paiement (défini côté feature pour rester dans le
/// périmètre ; s'appuie sur le client HTTP partagé).
final paymentServiceProvider = Provider<PaymentService>(
  (ref) => PaymentService(ref.watch(apiClientProvider)),
);

/// Nature d'un deep link de retour de paiement.
enum PaymentDeepLinkKind { none, success, cancel, invalid }

/// Parseur **pur** (testable, sans plateforme) des deep links de paiement
/// `coligo://payment/...`.
class PaymentDeepLink {
  const PaymentDeepLink(this.kind, {this.sessionId});

  final PaymentDeepLinkKind kind;
  final String? sessionId;

  /// - `coligo://payment/success?session_id=X` → success (avec `sessionId`) ;
  /// - `coligo://payment/success` sans `session_id` → invalid ;
  /// - `coligo://payment/cancel` → cancel ;
  /// - tout autre lien → none (ignoré, aucun crash).
  static PaymentDeepLink parse(Uri uri) {
    if (uri.scheme != 'coligo' || uri.host != 'payment') {
      return const PaymentDeepLink(PaymentDeepLinkKind.none);
    }
    final action = uri.pathSegments.isNotEmpty ? uri.pathSegments.first : '';
    if (action == 'cancel') {
      return const PaymentDeepLink(PaymentDeepLinkKind.cancel);
    }
    if (action == 'success') {
      final sessionId = uri.queryParameters['session_id'];
      if (sessionId == null || sessionId.isEmpty) {
        return const PaymentDeepLink(PaymentDeepLinkKind.invalid);
      }
      return PaymentDeepLink(PaymentDeepLinkKind.success, sessionId: sessionId);
    }
    return const PaymentDeepLink(PaymentDeepLinkKind.none);
  }
}
