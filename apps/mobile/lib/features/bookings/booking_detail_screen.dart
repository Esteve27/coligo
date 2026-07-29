import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../core/network/api_exception.dart';
import '../../shared/format/formatters.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/models/booking.dart';
import '../../shared/widgets/state_views.dart';
import '../../shared/widgets/status_chip.dart';
import '../payments/payment_service.dart';
import 'widgets/tracking_actions.dart';

/// Détail d'une réservation + suivi. **Lecture seule** : aucune action de
/// paiement, aucun changement de statut (réservé aux phases ultérieures).
class BookingDetailScreen extends ConsumerWidget {
  const BookingDetailScreen({super.key, required this.bookingId});

  final String bookingId;

  /// Étapes du parcours nominal (hors annulation / litige).
  static const _steps = [
    'pending',
    'accepted',
    'picked_up',
    'in_transit',
    'delivered',
  ];

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final async = ref.watch(bookingDetailProvider(bookingId));
    final myId = ref.watch(sessionProvider).user?.id;

    return Scaffold(
      appBar: AppBar(title: Text('${s.bookings} · ${_shortRef(bookingId)}')),
      body: async.when(
        loading: () => const LoadingView(),
        error: (_, __) => ErrorStateView(
          message: s.loadError,
          onRetry: () => ref.invalidate(bookingDetailProvider(bookingId)),
        ),
        data: (b) => ListView(
          padding: const EdgeInsets.all(20),
          children: [
            _header(context, s, b),
            const SizedBox(height: 16),
            _card(child: _tracking(context, s, b)),
            const SizedBox(height: 12),
            _card(child: _summary(context, s, b)),
            if (b.parcel != null) ...[
              const SizedBox(height: 12),
              _card(child: _parcel(context, s, b)),
            ],
            if (b.trip != null) ...[
              const SizedBox(height: 12),
              _card(child: _trip(context, s, b)),
            ],
            // Codes de suivi : visibles **uniquement pour l'expéditeur**, qui les
            // communique au voyageur au bon moment. Le voyageur les saisit (il ne
            // les voit pas sur son écran).
            if (myId != null &&
                b.senderId == myId &&
                (b.pickupCode ?? b.deliveryCode) != null) ...[
              const SizedBox(height: 12),
              _card(child: _codes(context, s, b)),
            ],
            const SizedBox(height: 20),
            _PayNowButton(booking: b),
            TrackingActions(booking: b),
            FilledButton.icon(
              onPressed: () => context.push('/messages/${b.id}'),
              icon: const Icon(LucideIcons.messageSquare, size: 18),
              label: Text(s.openConversation),
            ),
          ],
        ),
      ),
    );
  }

  String _shortRef(String id) =>
      id.length >= 8 ? id.substring(0, 8).toUpperCase() : id.toUpperCase();

  Widget _header(BuildContext context, AppStrings s, Booking b) {
    return Row(
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('${s.bookingRef} ${b.shortRef}',
                  style: const TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w800,
                      color: ColiGoTheme.textStrong)),
              const SizedBox(height: 4),
              Text(s.paymentStatusLabel(b.paymentStatus),
                  style: const TextStyle(
                      color: ColiGoTheme.textMuted, fontSize: 13)),
            ],
          ),
        ),
        StatusChip(status: b.status, label: s.statusLabel(b.status)),
      ],
    );
  }

  Widget _tracking(BuildContext context, AppStrings s, Booking b) {
    final status = b.status ?? '';
    if (status == 'cancelled' || status == 'disputed') {
      return Row(
        children: [
          Icon(
            status == 'cancelled'
                ? LucideIcons.circleX
                : LucideIcons.triangleAlert,
            color: ColiGoTheme.danger,
            size: 20,
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              s.statusLabel(status),
              style: const TextStyle(
                  fontWeight: FontWeight.w800, color: ColiGoTheme.textStrong),
            ),
          ),
        ],
      );
    }

    final currentIndex = _steps.indexOf(status);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _sectionTitle(s.tracking),
        const SizedBox(height: 12),
        for (var i = 0; i < _steps.length; i++)
          _TimelineRow(
            label: s.statusLabel(_steps[i]),
            reached: currentIndex >= 0 && i <= currentIndex,
            isLast: i == _steps.length - 1,
          ),
      ],
    );
  }

  Widget _summary(BuildContext context, AppStrings s, Booking b) {
    final locale = Localizations.localeOf(context).languageCode;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _sectionTitle(s.bookingSummary),
        const SizedBox(height: 10),
        _row(s.amount, Fmt.money(b.priceUsd, b.currency ?? 'USD') ?? '—'),
        _row(s.paymentStatus, s.paymentStatusLabel(b.paymentStatus)),
        if (b.travelerPayoutUsd != null)
          _row(s.travelerPayout,
              Fmt.money(b.travelerPayoutUsd, b.currency ?? 'USD') ?? '—'),
        _row(s.tr('Date', 'Date'), Fmt.date(b.createdAt, locale)),
      ],
    );
  }

  Widget _parcel(BuildContext context, AppStrings s, Booking b) {
    final p = b.parcel!;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _sectionTitle(s.parcelSection),
        const SizedBox(height: 10),
        if (p.title?.isNotEmpty == true) _row(s.parcelTitle, p.title!),
        _row(
          s.tr('Itinéraire', 'Route'),
          Fmt.route(p.departureCity, p.departureCountry, p.arrivalCity,
              p.arrivalCountry),
        ),
        _row(s.weightKgLabel, Fmt.weightKg(p.weightKg)),
      ],
    );
  }

  Widget _trip(BuildContext context, AppStrings s, Booking b) {
    final t = b.trip!;
    final locale = Localizations.localeOf(context).languageCode;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _sectionTitle(s.tripSection),
        const SizedBox(height: 10),
        _row(
          s.tr('Itinéraire', 'Route'),
          Fmt.route(t.departureCity, t.departureCountry, t.arrivalCity,
              t.arrivalCountry),
        ),
        _row(s.departureDate, Fmt.date(t.departureDate, locale)),
        _row(s.availableWeight, Fmt.weightKg(t.availableWeightKg)),
      ],
    );
  }

  Widget _codes(BuildContext context, AppStrings s, Booking b) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _sectionTitle(s.senderCodesTitle),
        const SizedBox(height: 6),
        Text(
          s.senderCodesHint,
          style: const TextStyle(color: ColiGoTheme.textMuted, fontSize: 12.5),
        ),
        const SizedBox(height: 10),
        if (b.pickupCode != null) _row(s.pickupCode, b.pickupCode!),
        if (b.deliveryCode != null) _row(s.deliveryCode, b.deliveryCode!),
      ],
    );
  }

  Widget _card({required Widget child}) => Builder(
        builder: (context) => Container(
          width: double.infinity,
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: ColiGoTheme.surface,
            borderRadius: BorderRadius.circular(ColiGoTheme.radiusCard),
            border: Border.all(color: ColiGoTheme.border),
          ),
          child: child,
        ),
      );

  Widget _sectionTitle(String text) => Text(
        text,
        style: const TextStyle(
          fontSize: 13,
          fontWeight: FontWeight.w800,
          color: ColiGoTheme.textStrong,
          letterSpacing: 0.2,
        ),
      );

  Widget _row(String label, String value) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 5),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SizedBox(
              width: 130,
              child: Text(label,
                  style: const TextStyle(
                      color: ColiGoTheme.textMuted, fontSize: 13)),
            ),
            Expanded(
              child: Text(value,
                  style: const TextStyle(
                      color: ColiGoTheme.textStrong,
                      fontSize: 13,
                      fontWeight: FontWeight.w600)),
            ),
          ],
        ),
      );
}

/// Bouton « Payer maintenant » — visible **uniquement** pour l'expéditeur d'une
/// réservation **acceptée et non encore payée**. Ouvre Stripe Checkout hébergé
/// (URL renvoyée par le backend) via le navigateur ; aucune donnée de carte
/// n'est saisie dans l'app. Le retour est traité par le deep link
/// `coligo://payment/success` (voir PaymentDeepLinkListener).
class _PayNowButton extends ConsumerStatefulWidget {
  const _PayNowButton({required this.booking});

  final Booking booking;

  @override
  ConsumerState<_PayNowButton> createState() => _PayNowButtonState();
}

class _PayNowButtonState extends ConsumerState<_PayNowButton> {
  bool _loading = false;

  bool _isPayable(String? paymentStatus) =>
      paymentStatus == null ||
      paymentStatus == 'unpaid' ||
      paymentStatus == 'pending';

  Future<void> _pay() async {
    if (_loading) return; // anti double-tap
    final s = AppStrings.of(context);
    setState(() => _loading = true);
    try {
      final session = await ref
          .read(paymentServiceProvider)
          .createCheckoutSession(widget.booking.id);
      if (!mounted) return;

      if (session.paid) {
        ref.invalidate(bookingDetailProvider(widget.booking.id));
        ref.invalidate(myBookingsProvider);
        _snack(
          s.tr('Cette réservation est déjà payée.',
              'This booking is already paid.'),
          success: true,
        );
        return;
      }

      final url = session.url;
      if (url == null || url.isEmpty) {
        _snack(s.tr('Impossible d’ouvrir le paiement pour le moment.',
            'Could not open payment right now.'));
        return;
      }

      final opened =
          await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
      if (!opened && mounted) {
        _snack(s.tr('Impossible d’ouvrir le paiement pour le moment.',
            'Could not open payment right now.'));
      }
    } on ApiException catch (e) {
      _snack(e.message);
    } catch (_) {
      _snack(s.tr('Une erreur est survenue.', 'Something went wrong.'));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _snack(String message, {bool success = false}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(
        content: Text(message),
        backgroundColor: success ? ColiGoTheme.success : null,
      ));
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final b = widget.booking;
    final myId = ref.watch(sessionProvider).user?.id;
    final isSender = myId != null && b.senderId == myId;
    final payable = b.status == 'accepted' && _isPayable(b.paymentStatus);

    // Jamais pour le voyageur, ni pour une réservation non acceptée ou payée.
    if (!isSender || !payable) return const SizedBox.shrink();

    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: FilledButton.icon(
        onPressed: _loading ? null : _pay,
        style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(50)),
        icon: _loading
            ? const SizedBox(
                width: 18,
                height: 18,
                child: CircularProgressIndicator(
                  strokeWidth: 2.2,
                  valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                ),
              )
            : const Icon(LucideIcons.creditCard, size: 18),
        label: Text(
          _loading
              ? s.tr('Ouverture du paiement…', 'Opening payment…')
              : s.tr('Payer maintenant', 'Pay now'),
        ),
      ),
    );
  }
}

/// Ligne de timeline : pastille + trait vertical, colorée si l'étape est atteinte.
class _TimelineRow extends StatelessWidget {
  const _TimelineRow({
    required this.label,
    required this.reached,
    required this.isLast,
  });

  final String label;
  final bool reached;
  final bool isLast;

  @override
  Widget build(BuildContext context) {
    final color = reached ? ColiGoTheme.primary : ColiGoTheme.border;
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Column(
            children: [
              Container(
                width: 16,
                height: 16,
                decoration: BoxDecoration(
                  color: reached ? ColiGoTheme.primary : ColiGoTheme.surface,
                  border: Border.all(color: color, width: 2),
                  shape: BoxShape.circle,
                ),
                child: reached
                    ? const Icon(LucideIcons.check,
                        size: 10, color: Colors.white)
                    : null,
              ),
              if (!isLast)
                Expanded(
                  child: Container(width: 2, color: color),
                ),
            ],
          ),
          const SizedBox(width: 12),
          Padding(
            padding: const EdgeInsets.only(bottom: 14),
            child: Text(
              label,
              style: TextStyle(
                fontSize: 14,
                fontWeight: reached ? FontWeight.w700 : FontWeight.w500,
                color:
                    reached ? ColiGoTheme.textStrong : ColiGoTheme.textMuted,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
