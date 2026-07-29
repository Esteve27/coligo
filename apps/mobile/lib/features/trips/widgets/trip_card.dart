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
      {super.key,
      required this.trip,
      this.showTraveler = false,
      this.trailing,
      this.onTap});

  final Trip trip;
  final bool showTraveler;
  final Widget? trailing;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final locale = Localizations.localeOf(context).languageCode;
    final price = Fmt.money(trip.pricePerKgUsd, 'USD');

    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: ColigoSectionCard(
        onTap: onTap,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  width: 44,
                  height: 44,
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      colors: [
                        ColiGoTheme.primary.withValues(alpha: 0.14),
                        ColiGoTheme.secondary.withValues(alpha: 0.14),
                      ],
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                    ),
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: const Icon(LucideIcons.plane,
                      color: ColiGoTheme.primary, size: 21),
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
                const Spacer(),
                if (price != null) _pricePill('$price/kg'),
              ],
            ),
            if (trailing != null) ...[
              const SizedBox(height: 14),
              const Divider(height: 1, color: ColiGoTheme.border),
              const SizedBox(height: 12),
              SizedBox(width: double.infinity, child: trailing!),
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

  Widget _pricePill(String text) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
        decoration: BoxDecoration(
          color: ColiGoTheme.tintBlue,
          borderRadius: BorderRadius.circular(ColiGoTheme.radiusPill),
        ),
        child: Text(text,
            style: const TextStyle(
                color: ColiGoTheme.primary,
                fontSize: 13,
                fontWeight: FontWeight.w800)),
      );
}
