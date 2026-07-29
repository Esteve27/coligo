import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../app/providers.dart';
import '../../core/network/api_exception.dart';
import '../../shared/design_system/colitrip_design_system.dart';
import '../../shared/format/formatters.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/models/booking.dart';
import '../../shared/status/booking_presentation.dart';
import '../../shared/status/status_tone.dart';
import '../payments/payment_service.dart';
import 'widgets/tracking_actions.dart';

/// Détail réservation + suivi (PHASE 91-F) — refonte « Ligne claire ».
///
/// Hiérarchie : état → route → **prochaine action** → timeline → paiement →
/// colis/trajet → participants → codes sécurisés → support. Les **règles métier
/// sont inchangées** : `_PayNowButton` et [TrackingActions] portent les
/// autorisations (mêmes conditions que le web) ; les codes ne sont visibles que
/// par l'expéditeur ; aucun payout n'est présenté comme versé prématurément.
class BookingDetailScreen extends ConsumerWidget {
  const BookingDetailScreen({super.key, required this.bookingId});

  final String bookingId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final async = ref.watch(bookingDetailProvider(bookingId));

    return Scaffold(
      backgroundColor: ColiTripColors.appBackground,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            ColiTripScreenHeader(
              title: '${s.bookings} · ${_shortRef(bookingId)}',
              subtitle: s.tr('Détail & suivi', 'Detail & tracking'),
              onBack: () => context.pop(),
            ),
            Expanded(
              child: async.when(
                loading: () => const _DetailSkeleton(),
                error: (_, __) => ColiTripErrorState(
                  title: s.loadError,
                  onRetry: () =>
                      ref.invalidate(bookingDetailProvider(bookingId)),
                  retryLabel: s.retry,
                ),
                data: (b) => _BookingBody(booking: b),
              ),
            ),
          ],
        ),
      ),
    );
  }

  static String _shortRef(String id) =>
      id.length >= 8 ? id.substring(0, 8).toUpperCase() : id.toUpperCase();
}

class _BookingBody extends ConsumerWidget {
  const _BookingBody({required this.booking});

  final Booking booking;

  static const _inTransit = {'picked_up', 'in_transit', 'in_progress'};

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final b = booking;
    final myId = ref.watch(sessionProvider).user?.id;
    final isSender = myId != null && b.senderId == myId;
    final hasCodes = isSender && (b.pickupCode ?? b.deliveryCode) != null;

    return ListView(
      padding: const EdgeInsets.fromLTRB(
        ColiTripSpacing.screenHMargin,
        ColiTripSpacing.s16,
        ColiTripSpacing.screenHMargin,
        ColiTripSpacing.s32,
      ),
      children: [
        // A — état principal.
        _StatusHero(booking: b),
        const SizedBox(height: ColiTripSpacing.s24),

        // B — route.
        ColiTripObjectCard(child: _routeLine(b)),
        const SizedBox(height: ColiTripSpacing.s24),

        // C — prochaine action (un seul bloc : paiement puis suivi).
        _PayNowButton(booking: b),
        TrackingActions(booking: b),

        // D — timeline.
        ColiTripSection(
          title: s.tracking,
          child: _Tracking(booking: b),
        ),
        const SizedBox(height: ColiTripSpacing.s24),

        // E — paiement.
        _PaymentSection(booking: b),

        // F — colis & trajet.
        if (b.parcel != null) ...[
          const SizedBox(height: ColiTripSpacing.s24),
          _ParcelPreview(booking: b),
        ],
        if (b.trip != null) ...[
          const SizedBox(height: ColiTripSpacing.s24),
          _TripPreview(booking: b),
        ],

        // G — participants & messagerie.
        const SizedBox(height: ColiTripSpacing.s24),
        _Participants(booking: b, myId: myId),

        // H — codes sécurisés (expéditeur uniquement).
        if (hasCodes) ...[
          const SizedBox(height: ColiTripSpacing.s24),
          _CodesSection(booking: b),
        ],

        // J — support.
        const SizedBox(height: ColiTripSpacing.s24),
        ColiTripTertiaryButton(
          label: s.bookingContactSupport,
          icon: LucideIcons.headset,
          onPressed: () => context.push('/support'),
        ),
      ],
    );
  }

  Widget _routeLine(Booking b) {
    final p = b.parcel;
    final t = b.trip;
    final moving = _inTransit.contains(b.status);
    return ColiTripRouteLine(
      orientation: Axis.vertical,
      points: [
        ColiTripRoutePoint(
          label: p?.departureCity ?? t?.departureCity ?? '—',
          sublabel: p?.departureCountry ?? t?.departureCountry,
          state: moving ? ColiTripNodeState.done : ColiTripNodeState.active,
        ),
        ColiTripRoutePoint(
          label: p?.arrivalCity ?? t?.arrivalCity ?? '—',
          sublabel: p?.arrivalCountry ?? t?.arrivalCountry,
          state: moving ? ColiTripNodeState.active : ColiTripNodeState.future,
        ),
      ],
    );
  }
}

/// A — bandeau d'état : référence, statut, statut de paiement (texte).
class _StatusHero extends StatelessWidget {
  const _StatusHero({required this.booking});

  final Booking booking;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('${s.bookingRef} ${booking.shortRef}',
                  style: ColiTripTypography.sectionTitle),
              const SizedBox(height: ColiTripSpacing.s4),
              Text(s.paymentStatusLabel(booking.paymentStatus),
                  style: ColiTripTypography.bodySmall),
            ],
          ),
        ),
        const SizedBox(width: ColiTripSpacing.s8),
        ColiTripStatusBadge(
          label: s.statusLabel(booking.status),
          tone: statusTone(booking.status),
        ),
      ],
    );
  }
}

/// D — timeline : jalons réels, ou bandeau dédié si annulée / en litige.
class _Tracking extends StatelessWidget {
  const _Tracking({required this.booking});

  final Booking booking;

  String _title(AppStrings s, BookingMilestone m) => switch (m) {
        BookingMilestone.created => s.bookingTlCreated,
        BookingMilestone.paid => s.bookingTlPaid,
        BookingMilestone.pickedUp => s.bookingTlPickedUp,
        BookingMilestone.inTransit => s.bookingTlInTransit,
        BookingMilestone.delivered => s.bookingTlDelivered,
      };

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    if (bookingIsBlocked(booking.status)) {
      final cancelled = booking.status == 'cancelled';
      return cancelled
          ? ColiTripBanner.error(s.bookingTrackingBlockedCancelled,
              title: s.statusLabel(booking.status))
          : ColiTripBanner.warning(s.bookingTrackingBlockedDisputed,
              title: s.statusLabel(booking.status));
    }
    final steps = bookingTimeline(booking.status, booking.paymentStatus);
    return ColiTripTimeline(
      steps: [
        for (final step in steps)
          ColiTripTimelineStep(
            title: _title(s, step.milestone),
            state: step.state,
          ),
      ],
    );
  }
}

/// E — bloc paiement : montant en vedette + statut + note de sécurité. Aucun
/// bouton ici (le CTA « Payer » est dans la zone d'action). Ne présente jamais
/// un versement comme effectué : seul le statut backend est reflété.
class _PaymentSection extends StatelessWidget {
  const _PaymentSection({required this.booking});

  final Booking booking;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final b = booking;
    final currency = b.currency ?? 'USD';
    final total = _fmt(b.priceUsd);

    return ColiTripSection(
      title: s.bookingPaymentSection,
      child: ColiTripFinancialSurface(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(s.bookingPaymentTotal,
                          style: ColiTripTypography.bodySmall),
                      const SizedBox(height: ColiTripSpacing.s4),
                      if (total != null)
                        ColiTripAmount(
                          value: total,
                          currency: currency,
                          variant: ColiTripAmountVariant.hero,
                        )
                      else
                        const Text('—', style: ColiTripTypography.financialHero),
                    ],
                  ),
                ),
                ColiTripStatusBadge(
                  label: s.paymentStatusLabel(b.paymentStatus),
                  tone: statusTone(b.paymentStatus),
                ),
              ],
            ),
            if (b.travelerPayoutUsd != null) ...[
              const SizedBox(height: ColiTripSpacing.s12),
              Row(
                children: [
                  Expanded(
                    child: Text(s.travelerPayout,
                        style: ColiTripTypography.bodySmall),
                  ),
                  Text(
                    Fmt.money(b.travelerPayoutUsd, currency) ?? '—',
                    style: ColiTripTypography.financialInline,
                  ),
                ],
              ),
            ],
            const SizedBox(height: ColiTripSpacing.s12),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Icon(LucideIcons.shieldCheck,
                    size: ColiTripIconSizes.inline,
                    color: ColiTripColors.inkTertiary),
                const SizedBox(width: ColiTripSpacing.s8),
                Expanded(
                  child: Text(s.bookingPaymentSecurityNote,
                      style: ColiTripTypography.caption),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  static String? _fmt(double? v) {
    if (v == null) return null;
    return v == v.roundToDouble() ? v.toStringAsFixed(0) : v.toStringAsFixed(2);
  }
}

/// F — aperçu colis (léger). Ouvre le détail colis si des données existent.
class _ParcelPreview extends StatelessWidget {
  const _ParcelPreview({required this.booking});

  final Booking booking;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final p = booking.parcel!;
    return ColiTripSection(
      title: s.parcelSection,
      child: Column(
        children: [
          _InfoRow(
            label: s.tr('Itinéraire', 'Route'),
            value: Fmt.route(p.departureCity, p.departureCountry,
                p.arrivalCity, p.arrivalCountry),
          ),
          _InfoRow(label: s.weightKgLabel, value: Fmt.weightKg(p.weightKg)),
          const SizedBox(height: ColiTripSpacing.s8),
          Align(
            alignment: Alignment.centerLeft,
            child: ColiTripTertiaryButton(
              label: s.bookingViewParcel,
              icon: LucideIcons.package,
              onPressed: () => context.push('/parcels/${p.id}', extra: p),
            ),
          ),
        ],
      ),
    );
  }
}

/// F — aperçu trajet (léger). Ouvre le détail trajet si des données existent.
class _TripPreview extends StatelessWidget {
  const _TripPreview({required this.booking});

  final Booking booking;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final locale = Localizations.localeOf(context).languageCode;
    final t = booking.trip!;
    return ColiTripSection(
      title: s.tripSection,
      child: Column(
        children: [
          _InfoRow(
            label: s.tr('Itinéraire', 'Route'),
            value: Fmt.route(t.departureCity, t.departureCountry,
                t.arrivalCity, t.arrivalCountry),
          ),
          _InfoRow(
              label: s.departureDate, value: Fmt.date(t.departureDate, locale)),
          const SizedBox(height: ColiTripSpacing.s8),
          Align(
            alignment: Alignment.centerLeft,
            child: ColiTripTertiaryButton(
              label: s.bookingViewTrip,
              icon: LucideIcons.plane,
              onPressed: () => context.push('/trips/${t.id}', extra: t),
            ),
          ),
        ],
      ),
    );
  }
}

/// G — participants (données déjà autorisées) + accès à la conversation.
class _Participants extends StatelessWidget {
  const _Participants({required this.booking, required this.myId});

  final Booking booking;
  final String? myId;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final b = booking;
    final iAmSender = myId != null && b.senderId == myId;
    final iAmTraveler = myId != null && b.travelerId == myId;

    return ColiTripSection(
      title: s.bookingParticipants,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _ParticipantRow(
            role: s.bookingRoleSender,
            name: b.senderName,
            you: iAmSender,
            youLabel: s.bookingRoleYou,
          ),
          _ParticipantRow(
            role: s.bookingRoleTraveler,
            name: b.travelerName,
            you: iAmTraveler,
            youLabel: s.bookingRoleYou,
          ),
          const SizedBox(height: ColiTripSpacing.s12),
          ColiTripSecondaryButton(
            label: s.bookingSendMessage,
            icon: LucideIcons.messageSquare,
            onPressed: () => context.push('/messages/${b.id}'),
          ),
        ],
      ),
    );
  }
}

class _ParticipantRow extends StatelessWidget {
  const _ParticipantRow({
    required this.role,
    required this.name,
    required this.you,
    required this.youLabel,
  });

  final String role;
  final String? name;
  final bool you;
  final String youLabel;

  @override
  Widget build(BuildContext context) {
    final display = (name != null && name!.trim().isNotEmpty)
        ? name!.trim()
        : '—';
    final initials = display == '—'
        ? '?'
        : display.trim().split(RegExp(r'\s+')).take(2).map((w) => w[0]).join().toUpperCase();
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: ColiTripSpacing.s8),
      child: Row(
        children: [
          Container(
            width: 40,
            height: 40,
            alignment: Alignment.center,
            decoration: const BoxDecoration(
              color: ColiTripColors.surfaceSecondary,
              shape: BoxShape.circle,
            ),
            child: Text(initials,
                style: ColiTripTypography.labelMedium
                    .copyWith(color: ColiTripColors.inkSecondary)),
          ),
          const SizedBox(width: ColiTripSpacing.s12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(role, style: ColiTripTypography.caption),
                Text(
                  you ? '$display · $youLabel' : display,
                  style: ColiTripTypography.labelLarge,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// H — codes de suivi (**expéditeur uniquement**). Affichés en clair (règle de
/// visibilité inchangée) avec copie. Le voyageur ne voit jamais ce bloc.
class _CodesSection extends StatelessWidget {
  const _CodesSection({required this.booking});

  final Booking booking;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final b = booking;
    return ColiTripSection(
      title: s.senderCodesTitle,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(s.senderCodesHint, style: ColiTripTypography.bodySmall),
          const SizedBox(height: ColiTripSpacing.s12),
          if (b.pickupCode != null)
            _CodeRow(label: s.pickupCode, code: b.pickupCode!),
          if (b.deliveryCode != null)
            _CodeRow(label: s.deliveryCode, code: b.deliveryCode!),
        ],
      ),
    );
  }
}

class _CodeRow extends StatelessWidget {
  const _CodeRow({required this.label, required this.code});

  final String label;
  final String code;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: ColiTripSpacing.s8),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label, style: ColiTripTypography.caption),
                const SizedBox(height: 2),
                Text(
                  code,
                  style: ColiTripTypography.financialInline
                      .copyWith(letterSpacing: 3),
                ),
              ],
            ),
          ),
          ColiTripIconButton(
            icon: LucideIcons.copy,
            semanticLabel: s.bookingCodeCopy,
            onPressed: () {
              // Copie best-effort ; la confirmation s'affiche immédiatement.
              unawaited(Clipboard.setData(ClipboardData(text: code)));
              showColiTripSnack(context, s.bookingCodeCopied);
            },
          ),
        ],
      ),
    );
  }
}

/// Ligne label / valeur (aperçus colis / trajet).
class _InfoRow extends StatelessWidget {
  const _InfoRow({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: ColiTripSpacing.s8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 120,
            child: Text(label, style: ColiTripTypography.bodySmall),
          ),
          Expanded(child: Text(value, style: ColiTripTypography.labelLarge)),
        ],
      ),
    );
  }
}

/// Bouton « Payer maintenant » — visible **uniquement** pour l'expéditeur d'une
/// réservation **acceptée et non encore payée**. Ouvre Stripe Checkout hébergé
/// (URL backend) via le navigateur ; aucune donnée de carte dans l'app. Le
/// retour est traité par le deep link `coligo://payment/success`.
/// **Logique inchangée** ; seul le rendu est passé au design system.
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
        showColiTripSnack(
          context,
          s.tr('Cette réservation est déjà payée.',
              'This booking is already paid.'),
          tone: ColiTripTone.success,
        );
        return;
      }

      final url = session.url;
      if (url == null || url.isEmpty) {
        showColiTripSnack(
            context,
            s.tr('Impossible d’ouvrir le paiement pour le moment.',
                'Could not open payment right now.'),
            tone: ColiTripTone.danger);
        return;
      }

      final opened =
          await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
      if (!opened && mounted) {
        showColiTripSnack(
            context,
            s.tr('Impossible d’ouvrir le paiement pour le moment.',
                'Could not open payment right now.'),
            tone: ColiTripTone.danger);
      }
    } on ApiException catch (e) {
      if (mounted) showColiTripSnack(context, e.message, tone: ColiTripTone.danger);
    } catch (_) {
      if (mounted) {
        showColiTripSnack(
            context, s.tr('Une erreur est survenue.', 'Something went wrong.'),
            tone: ColiTripTone.danger);
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final b = widget.booking;
    final myId = ref.watch(sessionProvider).user?.id;
    final isSender = myId != null && b.senderId == myId;
    final payable = b.status == 'accepted' && _isPayable(b.paymentStatus);

    if (!isSender || !payable) return const SizedBox.shrink();

    return Padding(
      padding: const EdgeInsets.only(bottom: ColiTripSpacing.s12),
      child: ColiTripPrimaryButton(
        label: s.tr('Payer maintenant', 'Pay now'),
        icon: LucideIcons.creditCard,
        loading: _loading,
        onPressed: _pay,
      ),
    );
  }
}

/// Squelette structuré du détail pendant le chargement.
class _DetailSkeleton extends StatelessWidget {
  const _DetailSkeleton();

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(
        ColiTripSpacing.screenHMargin,
        ColiTripSpacing.s16,
        ColiTripSpacing.screenHMargin,
        ColiTripSpacing.s24,
      ),
      children: const [
        ColiTripSkeleton(width: 180, height: 22),
        SizedBox(height: ColiTripSpacing.s24),
        ColiTripObjectCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              ColiTripSkeleton(height: 12),
              SizedBox(height: ColiTripSpacing.s8),
              ColiTripSkeleton(width: 200, height: 12),
            ],
          ),
        ),
        SizedBox(height: ColiTripSpacing.s24),
        ColiTripSkeleton(height: 44, radius: ColiTripRadius.pill),
        SizedBox(height: ColiTripSpacing.s24),
        ColiTripSkeleton(width: 120, height: 14),
        SizedBox(height: ColiTripSpacing.s16),
        ColiTripSkeleton(height: 12),
        SizedBox(height: ColiTripSpacing.s8),
        ColiTripSkeleton(height: 12),
      ],
    );
  }
}
