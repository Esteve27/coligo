import 'dart:async';

import 'package:app_links/app_links.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../core/network/api_exception.dart';
import '../../shared/i18n/app_strings.dart';
import 'payment_service.dart';

/// Écoute les deep links `coligo://payment/...` (retour de Stripe Checkout
/// hébergé) et, au succès, confirme le paiement puis rafraîchit l'état.
///
/// - `coligo://payment/success?session_id=...` → `confirmCheckoutSession` +
///   invalidation réservations/portefeuille + message clair ;
/// - `coligo://payment/cancel` → message d'annulation ;
/// - lien invalide / sans `session_id` → message d'erreur, **aucun crash**.
///
/// Le **webhook Stripe signé reste la source de vérité** : cette confirmation
/// ne fait que synchroniser l'app plus vite.
class PaymentDeepLinkListener extends ConsumerStatefulWidget {
  const PaymentDeepLinkListener({super.key, required this.child});

  final Widget child;

  @override
  ConsumerState<PaymentDeepLinkListener> createState() =>
      _PaymentDeepLinkListenerState();
}

class _PaymentDeepLinkListenerState
    extends ConsumerState<PaymentDeepLinkListener> {
  AppLinks? _appLinks;
  StreamSubscription<Uri>? _sub;

  /// Sessions déjà traitées : évite une double confirmation (lien initial +
  /// flux, ou re-livraison du même intent).
  final Set<String> _handledSessions = <String>{};
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _appLinks = AppLinks();
    _sub = _appLinks!.uriLinkStream.listen(
      _handleUri,
      onError: (_) {},
    );
    _handleInitialLink();
  }

  Future<void> _handleInitialLink() async {
    try {
      final uri = await _appLinks!.getInitialLink();
      if (uri == null) return;
      WidgetsBinding.instance.addPostFrameCallback((_) => _handleUri(uri));
    } catch (_) {
      // Aucun lien initial exploitable : on ignore silencieusement.
    }
  }

  @override
  void dispose() {
    _sub?.cancel();
    super.dispose();
  }

  Future<void> _handleUri(Uri uri) async {
    final link = PaymentDeepLink.parse(uri);
    if (link.kind == PaymentDeepLinkKind.none) return;
    final s = AppStrings.of(context);

    if (link.kind == PaymentDeepLinkKind.cancel) {
      _snack(s.tr('Paiement annulé.', 'Payment cancelled.'));
      return;
    }

    if (link.kind == PaymentDeepLinkKind.invalid) {
      _snack(s.tr('Retour de paiement invalide.', 'Invalid payment return.'));
      return;
    }

    final sessionId = link.sessionId!;
    if (_busy || _handledSessions.contains(sessionId)) return;
    _handledSessions.add(sessionId);
    _busy = true;

    _snack(s.tr('Confirmation du paiement…', 'Confirming payment…'));
    try {
      final result = await ref
          .read(paymentServiceProvider)
          .confirmCheckoutSession(sessionId);
      if (!mounted) return;

      // Synchronisation de l'état après confirmation.
      ref.invalidate(myBookingsProvider);
      ref.invalidate(walletProvider);
      final bookingId = result.bookingId;
      if (bookingId != null && bookingId.isNotEmpty) {
        ref.invalidate(bookingDetailProvider(bookingId));
      }

      _snack(
        result.paid
            ? s.tr('Paiement confirmé. Merci !',
                'Payment confirmed. Thank you!')
            : s.tr('Paiement en cours de confirmation…',
                'Payment is being confirmed…'),
        success: result.paid,
      );
    } on ApiException catch (e) {
      _snack(e.message);
    } catch (_) {
      _snack(s.tr('Une erreur est survenue.', 'Something went wrong.'));
    } finally {
      _busy = false;
    }
  }

  void _snack(String message, {bool success = false}) {
    if (!mounted) return;
    final messenger = ScaffoldMessenger.maybeOf(context);
    messenger
      ?..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(
        content: Text(message),
        backgroundColor: success ? ColiGoTheme.success : null,
      ));
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
