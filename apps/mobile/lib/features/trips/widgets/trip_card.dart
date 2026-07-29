import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../shared/design_system/colitrip_design_system.dart';
import '../../../shared/format/formatters.dart';
import '../../../shared/i18n/app_strings.dart';
import '../../../shared/models/trip.dart';
import '../../../shared/status/status_tone.dart';
import '../../../shared/trips/trip_capacity.dart';

/// Carte trajet « Ligne claire » (PHASE 91-E) — objet métier tangible :
/// `ColiTripObjectCard` + `ColiTripRouteLine` + `ColiTripStatusBadge` +
/// capacité disponible. Carte entière cliquable, Semantics complète.
///
/// Réutilisée par « Mes trajets » et la marketplace voyageurs
/// ([showTraveler] = affiche le nom du voyageur ; [trailing] = action éventuelle
/// « Réserver »). Le cyan ne sert qu'à un mouvement réel (trajet en transit).
class TripCard extends StatelessWidget {
  const TripCard({
    super.key,
    required this.trip,
    this.showTraveler = false,
    this.trailing,
    this.onTap,
  });

  final Trip trip;
  final bool showTraveler;
  final Widget? trailing;
  final VoidCallback? onTap;

  static const _inTransit = {'picked_up', 'in_transit', 'in_progress'};

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final locale = Localizations.localeOf(context).languageCode;
    final price = Fmt.money(trip.pricePerKgUsd, 'USD');
    final dateText = Fmt.date(trip.departureDate, locale);
    final moving = _inTransit.contains(trip.status);
    final header =
        (showTraveler && trip.travelerName != null) ? trip.travelerName! : dateText;

    return Padding(
      padding: const EdgeInsets.only(bottom: ColiTripSpacing.s12),
      child: ColiTripObjectCard(
        onTap: onTap,
        semanticLabel: '$header · '
            '${trip.departureCity ?? trip.departureCountry ?? ''} → '
            '${trip.arrivalCity ?? trip.arrivalCountry ?? ''} · '
            '${s.statusLabel(trip.status)}',
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Text(
                    header,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: ColiTripTypography.cardTitle,
                  ),
                ),
                const SizedBox(width: ColiTripSpacing.s8),
                ColiTripStatusBadge(
                  label: s.statusLabel(trip.status),
                  tone: statusTone(trip.status),
                ),
              ],
            ),
            const SizedBox(height: ColiTripSpacing.s16),
            ColiTripRouteLine(
              points: [
                ColiTripRoutePoint(
                  label: trip.departureCity ?? trip.departureCountry ?? '—',
                  sublabel:
                      trip.departureCity != null ? trip.departureCountry : null,
                  state: moving
                      ? ColiTripNodeState.done
                      : ColiTripNodeState.active,
                ),
                ColiTripRoutePoint(
                  label: trip.arrivalCity ?? trip.arrivalCountry ?? '—',
                  sublabel:
                      trip.arrivalCity != null ? trip.arrivalCountry : null,
                  state: moving
                      ? ColiTripNodeState.active
                      : ColiTripNodeState.future,
                ),
              ],
            ),
            const SizedBox(height: ColiTripSpacing.s16),
            Row(
              children: [
                Flexible(child: TripCapacityMeta(availableKg: trip.availableWeightKg)),
                const SizedBox(width: ColiTripSpacing.s8),
                if (showTraveler) ...[
                  Text(dateText, style: ColiTripTypography.caption),
                  const SizedBox(width: ColiTripSpacing.s8),
                ],
                const Spacer(),
                if (price != null) _PricePill(text: '$price${s.pricePerKgSuffix}'),
              ],
            ),
            if (trailing != null) ...[
              const SizedBox(height: ColiTripSpacing.s16),
              SizedBox(width: double.infinity, child: trailing!),
            ],
          ],
        ),
      ),
    );
  }
}

/// Capacité disponible d'un trajet : icône + texte, teinté par l'état
/// (neutre / ambre si faible / rouge si complet). Jamais la couleur seule.
class TripCapacityMeta extends StatelessWidget {
  const TripCapacityMeta({super.key, required this.availableKg});

  final double? availableKg;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final capacity = TripCapacity.of(availableKg);
    final color = capacity.tone.strong;
    final text = capacity.isFull
        ? s.tripCapacityFull
        : s.tripCapacityAvailable(Fmt.weightKg(availableKg));

    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(LucideIcons.weight, size: ColiTripIconSizes.inline, color: color),
        const SizedBox(width: ColiTripSpacing.s4),
        Flexible(
          child: Text(
            text,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: ColiTripTypography.bodySmall.copyWith(color: color),
          ),
        ),
      ],
    );
  }
}

/// Pastille prix/kg (marque, discrète).
class _PricePill extends StatelessWidget {
  const _PricePill({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: const BoxDecoration(
        color: ColiTripColors.brandPrimarySoft,
        borderRadius: ColiTripRadius.pillAll,
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: ColiTripSpacing.s8,
          vertical: ColiTripSpacing.s4,
        ),
        child: Text(
          text,
          style: ColiTripTypography.labelMedium
              .copyWith(color: ColiTripColors.brandPrimary),
        ),
      ),
    );
  }
}
