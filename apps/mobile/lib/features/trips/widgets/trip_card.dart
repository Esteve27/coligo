import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../app/theme.dart';
import '../../../shared/format/formatters.dart';
import '../../../shared/i18n/app_strings.dart';
import '../../../shared/models/trip.dart';
import '../../../shared/widgets/status_chip.dart';

/// Carte trajet réutilisée par « Mes trajets » et la marketplace voyageurs.
class TripCard extends StatelessWidget {
  const TripCard({super.key, required this.trip, this.showTraveler = false, this.trailing});

  final Trip trip;

  /// Affiche le nom du voyageur (marketplace).
  final bool showTraveler;

  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final locale = Localizations.localeOf(context).languageCode;
    final price = Fmt.money(trip.pricePerKgUsd, 'USD');

    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    Fmt.route(trip.departureCity, trip.departureCountry,
                        trip.arrivalCity, trip.arrivalCountry),
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 15,
                      color: ColiGoTheme.textStrong,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                StatusChip(status: trip.status, label: s.statusLabel(trip.status)),
              ],
            ),
            if (showTraveler && trip.travelerName != null) ...[
              const SizedBox(height: 6),
              Text(
                '${s.by} ${trip.travelerName}',
                style: const TextStyle(
                  color: ColiGoTheme.textMuted,
                  fontSize: 13,
                ),
              ),
            ],
            const SizedBox(height: 12),
            Row(
              children: [
                _Meta(
                  icon: LucideIcons.calendar,
                  text: Fmt.date(trip.departureDate, locale),
                ),
                const SizedBox(width: 16),
                _Meta(
                  icon: LucideIcons.weight,
                  text: Fmt.weightKg(trip.availableWeightKg),
                ),
              ],
            ),
            if (price != null) ...[
              const SizedBox(height: 6),
              _Meta(icon: LucideIcons.banknote, text: '$price/kg'),
            ],
            if (trailing != null) ...[
              const SizedBox(height: 12),
              Align(alignment: Alignment.centerRight, child: trailing!),
            ],
          ],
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
        Text(
          text,
          style: const TextStyle(
            color: ColiGoTheme.textMuted,
            fontSize: 13,
            fontWeight: FontWeight.w600,
          ),
        ),
      ],
    );
  }
}
