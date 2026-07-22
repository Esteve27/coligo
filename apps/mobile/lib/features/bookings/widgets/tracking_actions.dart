import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../app/providers.dart';
import '../../../app/theme.dart';
import '../../../core/network/api_exception.dart';
import '../../../shared/i18n/app_strings.dart';
import '../../../shared/models/booking.dart';

/// Actions de suivi / livraison du détail réservation.
///
/// Affichées **selon le rôle (voyageur / expéditeur) et le statut**, en miroir
/// strict des conditions du web. N'utilise que des **endpoints existants** :
/// `confirm-pickup`, `confirm-delivery`, `cancel`, `cancel-with-refund`.
/// **Jamais** `release-payment` (admin only), aucun paiement/payout côté mobile.
///
/// La confirmation pickup/delivery passe par un **code OTP à 6 chiffres** saisi
/// par le voyageur ; le code n'est ni stocké ni journalisé.
class TrackingActions extends ConsumerStatefulWidget {
  const TrackingActions({super.key, required this.booking});

  final Booking booking;

  @override
  ConsumerState<TrackingActions> createState() => _TrackingActionsState();
}

class _TrackingActionsState extends ConsumerState<TrackingActions> {
  bool _busy = false;

  Booking get _b => widget.booking;
  String get _status => (_b.status ?? 'pending').toLowerCase();
  bool get _paid => (_b.paymentStatus ?? 'pending').toLowerCase() == 'paid';

  bool _isTraveler(String? myId) => myId != null && _b.travelerId == myId;
  bool _isSender(String? myId) => myId != null && _b.senderId == myId;
  bool _isParticipant(String? myId) => _isTraveler(myId) || _isSender(myId);

  // Conditions alignées sur le web (apps/web/.../bookings/page.tsx).
  bool _canConfirmPickup(String? myId) =>
      _isTraveler(myId) && _paid && _status == 'accepted';
  bool _canMarkInTransit(String? myId) =>
      _isTraveler(myId) && _paid && _status == 'picked_up';
  bool _canConfirmDelivery(String? myId) =>
      _isTraveler(myId) && _paid && _status == 'in_transit';
  bool _canCancel(String? myId) =>
      _isParticipant(myId) &&
      !_paid &&
      (_status == 'pending' || _status == 'accepted');
  bool _canCancelWithRefund(String? myId) =>
      _isParticipant(myId) &&
      _paid &&
      (_status == 'pending' || _status == 'accepted');

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final myId = ref.watch(sessionProvider).user?.id;

    final actions = <Widget>[];

    if (_canConfirmPickup(myId)) {
      actions.add(_primary(
        icon: LucideIcons.packageCheck,
        label: s.confirmPickupCta,
        onPressed: () => _confirm(pickup: true),
      ));
    }
    if (_canMarkInTransit(myId)) {
      actions.add(_primary(
        icon: LucideIcons.truck,
        label: s.markInTransitCta,
        onPressed: _markInTransit,
      ));
    }
    if (_canConfirmDelivery(myId)) {
      actions.add(_primary(
        icon: LucideIcons.circleCheckBig,
        label: s.confirmDeliveryCta,
        onPressed: () => _confirm(pickup: false),
      ));
    }
    // Annulation : remboursement si payé, sinon annulation simple (jamais les deux).
    if (_canCancelWithRefund(myId)) {
      actions.add(_secondary(
        label: s.cancelWithRefundCta,
        onPressed: () => _cancel(withRefund: true),
      ));
    } else if (_canCancel(myId)) {
      actions.add(_secondary(
        label: s.cancelBookingCta,
        onPressed: () => _cancel(withRefund: false),
      ));
    }

    if (actions.isEmpty) return const SizedBox.shrink();

    return Column(
      children: [
        for (var i = 0; i < actions.length; i++) ...[
          if (i > 0) const SizedBox(height: 10),
          actions[i],
        ],
        const SizedBox(height: 12),
      ],
    );
  }

  Widget _primary({
    required IconData icon,
    required String label,
    required VoidCallback onPressed,
  }) {
    return FilledButton.icon(
      onPressed: _busy ? null : onPressed,
      style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(50)),
      icon: _busy
          ? const SizedBox(
              width: 18,
              height: 18,
              child: CircularProgressIndicator(
                strokeWidth: 2.2,
                valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
              ),
            )
          : Icon(icon, size: 18),
      label: Text(label),
    );
  }

  Widget _secondary({required String label, required VoidCallback onPressed}) {
    return OutlinedButton(
      onPressed: _busy ? null : onPressed,
      style: OutlinedButton.styleFrom(
        minimumSize: const Size.fromHeight(48),
        foregroundColor: ColiGoTheme.danger,
        side: const BorderSide(color: ColiGoTheme.danger),
      ),
      child: Text(label),
    );
  }

  Future<void> _confirm({required bool pickup}) async {
    if (_busy) return;
    final s = AppStrings.of(context);
    final code = await _promptOtp(
      title: pickup ? s.confirmPickupCta : s.confirmDeliveryCta,
      hint: pickup ? s.enterPickupCode : s.enterDeliveryCode,
    );
    if (code == null) return; // dialogue annulé
    await _run(
      () {
        final svc = ref.read(bookingServiceProvider);
        return pickup
            ? svc.confirmPickup(_b.id, code)
            : svc.confirmDelivery(_b.id, code);
      },
      successMessage: pickup ? s.pickupConfirmed : s.deliveryConfirmed,
    );
  }

  Future<void> _markInTransit() async {
    if (_busy) return;
    final s = AppStrings.of(context);
    final ok = await _confirmDialog(message: s.markInTransitConfirm);
    if (ok != true) return;
    await _run(
      () => ref.read(bookingServiceProvider).markInTransit(_b.id),
      successMessage: s.inTransitConfirmed,
    );
  }

  Future<void> _cancel({required bool withRefund}) async {
    if (_busy) return;
    final s = AppStrings.of(context);
    final ok = await _confirmDialog(
      message: withRefund ? s.cancelWithRefundConfirm : s.cancelBookingConfirm,
    );
    if (ok != true) return;
    await _run(
      () {
        final svc = ref.read(bookingServiceProvider);
        return withRefund
            ? svc.cancelBookingWithRefund(_b.id)
            : svc.cancelBooking(_b.id);
      },
      successMessage: withRefund ? s.refundRequested : s.bookingCancelled,
    );
  }

  /// Exécute l'action, rafraîchit le détail + la liste, affiche un message.
  /// Anti double-appel via [_busy]. Aucune donnée sensible affichée/loggée.
  Future<void> _run(
    Future<Booking> Function() action, {
    required String successMessage,
  }) async {
    setState(() => _busy = true);
    final messenger = ScaffoldMessenger.of(context);
    try {
      await action();
      ref.invalidate(bookingDetailProvider(_b.id));
      ref.invalidate(myBookingsProvider);
      if (!mounted) return;
      messenger
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(
          content: Text(successMessage),
          backgroundColor: ColiGoTheme.success,
        ));
    } on ApiException catch (e) {
      if (!mounted) return;
      messenger
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(e.message)));
    } catch (_) {
      if (!mounted) return;
      final s = AppStrings.of(context);
      messenger
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(s.actionFailed)));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<String?> _promptOtp({
    required String title,
    required String hint,
  }) {
    return showDialog<String>(
      context: context,
      builder: (_) => _OtpDialog(title: title, hint: hint),
    );
  }

  Future<bool?> _confirmDialog({required String message}) {
    return showDialog<bool>(
      context: context,
      builder: (_) => _ConfirmDialog(message: message),
    );
  }
}

/// Dialogue de confirmation oui/non avec **garde anti double-pop** : une seule
/// réponse est renvoyée même si l'utilisateur tape deux fois très vite.
class _ConfirmDialog extends StatefulWidget {
  const _ConfirmDialog({required this.message});

  final String message;

  @override
  State<_ConfirmDialog> createState() => _ConfirmDialogState();
}

class _ConfirmDialogState extends State<_ConfirmDialog> {
  bool _answered = false;

  void _answer(bool value) {
    if (_answered) return;
    _answered = true;
    Navigator.of(context).pop(value);
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return AlertDialog(
      content: Text(widget.message),
      actions: [
        TextButton(onPressed: () => _answer(false), child: Text(s.back)),
        FilledButton(onPressed: () => _answer(true), child: Text(s.confirm)),
      ],
    );
  }
}

/// Dialogue de saisie du **code OTP à 6 chiffres**. Le bouton confirmer reste
/// désactivé tant que le code n'a pas exactement 6 chiffres (bloque un code
/// vide ou mal formé). Le code n'est jamais journalisé ni conservé.
class _OtpDialog extends StatefulWidget {
  const _OtpDialog({required this.title, required this.hint});

  final String title;
  final String hint;

  @override
  State<_OtpDialog> createState() => _OtpDialogState();
}

class _OtpDialogState extends State<_OtpDialog> {
  final _controller = TextEditingController();
  bool _submitted = false;

  static final _sixDigits = RegExp(r'^\d{6}$');
  String get _code => _controller.text.trim();
  bool get _valid => _sixDigits.hasMatch(_code);

  /// Renvoie le code une seule fois (garde anti double-pop).
  void _submit() {
    if (_submitted || !_valid) return;
    _submitted = true;
    Navigator.of(context).pop(_code);
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return AlertDialog(
      title: Text(widget.title),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            widget.hint,
            style: const TextStyle(color: ColiGoTheme.textMuted, fontSize: 13),
          ),
          const SizedBox(height: 14),
          TextField(
            controller: _controller,
            autofocus: true,
            keyboardType: TextInputType.number,
            maxLength: 6,
            inputFormatters: [FilteringTextInputFormatter.digitsOnly],
            decoration: InputDecoration(
              labelText: s.otpCodeLabel,
              counterText: '',
              border: const OutlineInputBorder(),
            ),
            onChanged: (_) => setState(() {}),
          ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: Text(s.back),
        ),
        FilledButton(
          onPressed: _valid ? _submit : null,
          child: Text(s.confirm),
        ),
      ],
    );
  }
}
