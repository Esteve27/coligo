import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../app/theme.dart';
import '../../../shared/format/formatters.dart';
import '../../../shared/i18n/app_strings.dart';
import '../../../shared/models/trip.dart';
import '../../../shared/ui/coligo_ui.dart';

/// Carte trajet réutilisée par « Mes trajets » et la marketplace voyageurs.
class TripCard extends StatelessWidget {
  const TripCard(
      {super.key, required this.trip, this.showTraveler = false, this.trailing});

  final Trip trip;
  final bool showTraveler;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final locale = Localizations.localeOf(context).languageCode;
    final price = Fmt.money(trip.pricePerKgUsd, 'USD');

    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: ColigoSectionCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(
                    color: ColiGoTheme.tintBlue,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: const Icon(LucideIcons.plane,
                      color: ColiGoTheme.primary, size: 20),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      if (showTraveler && trip.travelerName != null)
                        Text(
                          trip.travelerName!,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontWeight: FontWeight.w800,
                            fontSize: 14.5,
                            color: ColiGoTheme.textStrong,
                          ),
                        )
                      else
                        Text(
                          s.navTrips,
                          style: const TextStyle(
                            fontWeight: FontWeight.w800,
                            fontSize: 14.5,
                            color: ColiGoTheme.textStrong,
                          ),
                        ),
                      Text(
                        Fmt.date(trip.departureDate, locale),
                        style: const TextStyle(
                            color: ColiGoTheme.textMuted, fontSize: 12),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 8),
                ColigoStatusBadge.fromStatus(
                    trip.status, s.statusLabel(trip.status)),
              ],
            ),
            const SizedBox(height: 12),
            ColigoRouteLine(
              from: Fmt.place(trip.departureCity, trip.departureCountry),
              to: Fmt.place(trip.arrivalCity, trip.arrivalCountry),
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                _meta(LucideIcons.weight, Fmt.weightKg(trip.availableWeightKg)),
                if (price != null) ...[
                  const SizedBox(width: 14),
                  _meta(LucideIcons.banknote, '$price/kg'),
                ],
              ],
            ),
            if (trailing != null) ...[
              const SizedBox(height: 14),
              Align(alignment: Alignment.centerRight, child: trailing!),
            ],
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
          Text(text,
              style: const TextStyle(
                  color: ColiGoTheme.textMuted,
                  fontSize: 12.5,
                  fontWeight: FontWeight.w600)),
        ],
      );
}
