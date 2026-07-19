import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../app/theme.dart';
import '../../../shared/format/formatters.dart';
import '../../../shared/i18n/app_strings.dart';
import '../../../shared/models/booking.dart';
import '../../../shared/widgets/status_chip.dart';

/// Carte réservation (liste « Mes réservations »). Lecture seule.
class BookingCard extends StatelessWidget {
  const BookingCard({super.key, required this.booking, this.onTap});

  final Booking booking;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final locale = Localizations.localeOf(context).languageCode;
    // La route vient du colis, sinon du trajet.
    final p = booking.parcel;
    final t = booking.trip;
    final route = Fmt.route(
      p?.departureCity ?? t?.departureCity,
      p?.departureCountry ?? t?.departureCountry,
      p?.arrivalCity ?? t?.arrivalCity,
      p?.arrivalCountry ?? t?.arrivalCountry,
    );
    final amount = Fmt.money(booking.priceUsd, booking.currency ?? 'USD');

    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(ColiGoTheme.radiusCard),
        child: Padding(
          padding: const EdgeInsets.all(16),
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
                        fontSize: 14,
                        color: ColiGoTheme.textStrong,
                      ),
                    ),
                  ),
                  StatusChip(
                    status: booking.status,
                    label: s.statusLabel(booking.status),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Icon(LucideIcons.mapPin,
                      size: 16, color: ColiGoTheme.primary),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      route,
                      style: const TextStyle(
                        color: ColiGoTheme.textStrong,
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  if (amount != null)
                    _Meta(icon: LucideIcons.banknote, text: amount),
                  const SizedBox(width: 14),
                  _Meta(
                    icon: LucideIcons.creditCard,
                    text: s.paymentStatusLabel(booking.paymentStatus),
                  ),
                  const Spacer(),
                  Text(
                    Fmt.date(booking.createdAt, locale),
                    style: const TextStyle(
                      color: ColiGoTheme.textMuted,
                      fontSize: 12,
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Meta extends StatelessWidget {
  const _Meta({required this.icon, required this.text});
  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 15, color: ColiGoTheme.textMuted),
        const SizedBox(width: 5),
        Flexible(
          child: Text(
            text,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              color: ColiGoTheme.textMuted,
              fontSize: 13,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      ],
    );
  }
}
