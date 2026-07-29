import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../app/theme.dart';
import '../../../shared/format/formatters.dart';
import '../../../shared/i18n/app_strings.dart';
import '../../../shared/models/booking.dart';
import '../../../shared/ui/coligo_ui.dart';

/// Carte réservation (liste « Mes réservations »). Lecture seule.
class BookingCard extends StatelessWidget {
  const BookingCard({super.key, required this.booking, this.onTap});

  final Booking booking;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final locale = Localizations.localeOf(context).languageCode;
    final p = booking.parcel;
    final t = booking.trip;
    final amount = Fmt.money(booking.priceUsd, booking.currency ?? 'USD');

    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: ColigoSectionCard(
        onTap: onTap,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    '${s.bookingRef} ${booking.shortRef}',
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 13.5,
                      color: ColiGoTheme.textStrong,
                      letterSpacing: 0.3,
                    ),
                  ),
                ),
                ColigoStatusBadge.fromStatus(
                    booking.status, s.statusLabel(booking.status)),
              ],
            ),
            const SizedBox(height: 12),
            ColigoRouteLine(
              from: Fmt.place(p?.departureCity ?? t?.departureCity,
                  p?.departureCountry ?? t?.departureCountry),
              to: Fmt.place(p?.arrivalCity ?? t?.arrivalCity,
                  p?.arrivalCountry ?? t?.arrivalCountry),
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                if (amount != null)
                  _meta(LucideIcons.banknote, amount),
                const SizedBox(width: 14),
                Flexible(
                  child: _meta(LucideIcons.creditCard,
                      s.paymentStatusLabel(booking.paymentStatus)),
                ),
                const Spacer(),
                Text(
                  Fmt.date(booking.createdAt, locale),
                  style: const TextStyle(
                      color: ColiGoTheme.textMuted, fontSize: 12),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _meta(IconData icon, String text) => Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 14, color: ColiGoTheme.textMuted),
          const SizedBox(width: 5),
          Flexible(
            child: Text(text,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                    color: ColiGoTheme.textMuted,
                    fontSize: 12.5,
                    fontWeight: FontWeight.w600)),
          ),
        ],
      );
}
