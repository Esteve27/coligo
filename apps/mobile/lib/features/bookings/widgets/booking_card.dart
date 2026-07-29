import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../shared/design_system/colitrip_design_system.dart';
import '../../../shared/format/formatters.dart';
import '../../../shared/i18n/app_strings.dart';
import '../../../shared/models/booking.dart';
import '../../../shared/status/status_tone.dart';

/// Carte réservation « Ligne claire » (PHASE 91-F) — objet métier tangible.
/// Carte entière cliquable ; le détail porte les actions (pas de CTA ici).
///
/// [needsAction] : indice discret « À traiter » (calculé en amont via
/// `bookingNeedsMyAction`, jamais une autorisation).
class BookingCard extends StatelessWidget {
  const BookingCard({
    super.key,
    required this.booking,
    this.needsAction = false,
    this.onTap,
  });

  final Booking booking;
  final bool needsAction;
  final VoidCallback? onTap;

  static const _inTransit = {'picked_up', 'in_transit', 'in_progress'};

  bool get _paymentPending {
    final ps = booking.paymentStatus;
    return ps == 'unpaid' ||
        ps == 'pending' ||
        ps == 'failed' ||
        ps == 'requires_action';
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final locale = Localizations.localeOf(context).languageCode;
    final b = booking;
    final p = b.parcel;
    final t = b.trip;
    final amount = _amount(b.priceUsd);
    final moving = _inTransit.contains(b.status);

    final depCity = p?.departureCity ?? t?.departureCity;
    final depCountry = p?.departureCountry ?? t?.departureCountry;
    final arrCity = p?.arrivalCity ?? t?.arrivalCity;
    final arrCountry = p?.arrivalCountry ?? t?.arrivalCountry;

    return Padding(
      padding: const EdgeInsets.only(bottom: ColiTripSpacing.s12),
      child: ColiTripObjectCard(
        onTap: onTap,
        semanticLabel: '${s.bookingRef} ${b.shortRef} · '
            '${depCity ?? depCountry ?? ''} → ${arrCity ?? arrCountry ?? ''} · '
            '${s.statusLabel(b.status)}',
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Text(
                    '${s.bookingRef} ${b.shortRef}',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: ColiTripTypography.cardTitle,
                  ),
                ),
                const SizedBox(width: ColiTripSpacing.s8),
                ColiTripStatusBadge(
                  label: s.statusLabel(b.status),
                  tone: statusTone(b.status),
                ),
              ],
            ),
            const SizedBox(height: ColiTripSpacing.s16),
            ColiTripRouteLine(
              points: [
                ColiTripRoutePoint(
                  label: depCity ?? depCountry ?? '—',
                  sublabel: depCity != null ? depCountry : null,
                  state: moving
                      ? ColiTripNodeState.done
                      : ColiTripNodeState.active,
                ),
                ColiTripRoutePoint(
                  label: arrCity ?? arrCountry ?? '—',
                  sublabel: arrCity != null ? arrCountry : null,
                  state: moving
                      ? ColiTripNodeState.active
                      : ColiTripNodeState.future,
                ),
              ],
            ),
            const SizedBox(height: ColiTripSpacing.s16),
            Row(
              children: [
                if (amount != null) ...[
                  ColiTripAmount(
                    value: amount,
                    currency: b.currency ?? 'USD',
                  ),
                  const SizedBox(width: ColiTripSpacing.s12),
                ],
                const Spacer(),
                Text(Fmt.date(b.createdAt, locale),
                    style: ColiTripTypography.caption),
              ],
            ),
            if (needsAction || _paymentPending) ...[
              const SizedBox(height: ColiTripSpacing.s12),
              _ActionHint(
                paymentPending: _paymentPending,
                label: s.bookingHintToDo,
                paymentLabel: s.paymentStatusLabel(b.paymentStatus),
              ),
            ],
          ],
        ),
      ),
    );
  }

  static String? _amount(double? v) {
    if (v == null) return null;
    return v == v.roundToDouble() ? v.toStringAsFixed(0) : v.toStringAsFixed(2);
  }
}

/// Indice discret « à traiter » : ambre si l'attention est financière (paiement
/// en attente), sinon marque. Jamais porté par la seule couleur (texte présent).
class _ActionHint extends StatelessWidget {
  const _ActionHint({
    required this.paymentPending,
    required this.label,
    required this.paymentLabel,
  });

  final bool paymentPending;
  final String label;
  final String paymentLabel;

  @override
  Widget build(BuildContext context) {
    final tone = paymentPending ? ColiTripTone.warning : ColiTripTone.brand;
    final text = paymentPending ? paymentLabel : label;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(
          paymentPending ? LucideIcons.creditCard : LucideIcons.circleAlert,
          size: ColiTripIconSizes.inline,
          color: tone.strong,
        ),
        const SizedBox(width: ColiTripSpacing.s4),
        Flexible(
          child: Text(
            text,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: ColiTripTypography.labelMedium.copyWith(color: tone.strong),
          ),
        ),
      ],
    );
  }
}
