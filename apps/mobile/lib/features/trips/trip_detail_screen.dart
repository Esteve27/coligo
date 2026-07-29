import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../shared/design_system/colitrip_design_system.dart';
import '../../shared/format/formatters.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/models/trip.dart';
import '../../shared/status/status_tone.dart';
import 'widgets/trip_card.dart';

/// Détail d'un trajet (PHASE 91-E) — **lecture seule**, refonte « Ligne claire ».
///
/// Le trajet est fourni via `GoRouter.extra` (déjà chargé) : aucun endpoint
/// `GET /trips/:id`. Rappel KYC si l'identité n'est pas vérifiée (la publication
/// de trajets l'exige). **Aucune action métier inventée** : ni édition ni
/// suppression ; l'immuabilité une fois engagé est expliquée.
class TripDetailScreen extends ConsumerWidget {
  const TripDetailScreen({super.key, required this.tripId, this.trip});

  final String tripId;
  final Trip? trip;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final verified = ref.watch(sessionProvider).user?.isKycVerified ?? false;
    final t = trip;

    return Scaffold(
      backgroundColor: ColiTripColors.appBackground,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            ColiTripScreenHeader(
              title: t?.travelerName ?? s.navTrips,
              subtitle: s.tr('Détail du trajet', 'Trip detail'),
              onBack: () => context.pop(),
            ),
            Expanded(
              child: t == null
                  ? _Unavailable(
                      message: s.tr(
                        'Détails indisponibles. Revenez à la liste de vos trajets.',
                        'Details unavailable. Go back to your trips list.',
                      ),
                    )
                  : _TripBody(trip: t, verified: verified),
            ),
          ],
        ),
      ),
    );
  }
}

class _TripBody extends StatelessWidget {
  const _TripBody({required this.trip, required this.verified});

  final Trip trip;
  final bool verified;

  static const _engagedExcluded = {'published', 'draft'};

  bool get _engaged {
    final st = trip.status;
    return st != null && st.isNotEmpty && !_engagedExcluded.contains(st);
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final locale = Localizations.localeOf(context).languageCode;
    final t = trip;
    final price = Fmt.money(t.pricePerKgUsd, 'USD');
    final moving = statusTone(t.status) == ColiTripTone.progress;

    return ListView(
      padding: const EdgeInsets.fromLTRB(
        ColiTripSpacing.screenHMargin,
        ColiTripSpacing.s16,
        ColiTripSpacing.screenHMargin,
        ColiTripSpacing.s32,
      ),
      children: [
        // A + B — identité de l'objet : voyageur, statut, route.
        ColiTripObjectCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Le nom du voyageur est porté par l'en-tête ; ici, seul le statut.
              Align(
                alignment: Alignment.centerLeft,
                child: ColiTripStatusBadge(
                  label: s.statusLabel(t.status),
                  tone: statusTone(t.status),
                ),
              ),
              const SizedBox(height: ColiTripSpacing.s16),
              ColiTripRouteLine(
                orientation: Axis.vertical,
                points: [
                  ColiTripRoutePoint(
                    label: t.departureCity ?? t.departureCountry ?? '—',
                    sublabel:
                        t.departureCity != null ? t.departureCountry : null,
                    state: moving
                        ? ColiTripNodeState.done
                        : ColiTripNodeState.active,
                  ),
                  ColiTripRoutePoint(
                    label: t.arrivalCity ?? t.arrivalCountry ?? '—',
                    sublabel: t.arrivalCity != null ? t.arrivalCountry : null,
                    state: moving
                        ? ColiTripNodeState.active
                        : ColiTripNodeState.future,
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: ColiTripSpacing.s24),

        // C + D + E — dates, capacité, prix.
        ColiTripSection(
          title: s.tripDatesSection,
          child: Column(
            children: [
              _DetailRow(
                label: s.departureDate,
                value: Fmt.date(t.departureDate, locale),
              ),
              if (t.arrivalDate != null)
                _DetailRow(
                  label: s.arrivalDate,
                  value: Fmt.date(t.arrivalDate, locale),
                ),
              Padding(
                padding: const EdgeInsets.symmetric(vertical: ColiTripSpacing.s8),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    SizedBox(
                      width: 132,
                      child: Text(s.tripCapacitySection,
                          style: ColiTripTypography.bodySmall),
                    ),
                    Expanded(
                        child: TripCapacityMeta(availableKg: t.availableWeightKg)),
                  ],
                ),
              ),
              _DetailRow(
                label: s.pricePerKg,
                value: price != null
                    ? '$price${s.pricePerKgSuffix}'
                    : s.tripPriceDefault,
              ),
            ],
          ),
        ),

        // F/G — réservations / prochaines étapes + immuabilité.
        const SizedBox(height: ColiTripSpacing.s24),
        if (_engaged) ...[
          ColiTripBanner.info(s.tripEngagedNote),
          const SizedBox(height: ColiTripSpacing.s16),
          ColiTripSecondaryButton(
            label: s.viewMyBookings,
            icon: LucideIcons.calendarCheck,
            onPressed: () => context.push('/bookings'),
          ),
        ] else
          ColiTripBanner.info(s.tripSummaryVisibilityNote),

        // KYC — la publication exige une identité vérifiée (action contextuelle).
        if (!verified) ...[
          const SizedBox(height: ColiTripSpacing.s16),
          ColiTripBanner.warning(
            s.tripKycRequiredMessage,
            title: s.tripKycRequiredTitle,
          ),
          const SizedBox(height: ColiTripSpacing.s12),
          ColiTripSecondaryButton(
            label: s.verifyIdentity,
            icon: LucideIcons.shieldCheck,
            onPressed: () => context.push('/kyc'),
          ),
        ],
      ],
    );
  }
}

/// Ligne label / valeur (lecture seule).
class _DetailRow extends StatelessWidget {
  const _DetailRow({required this.label, required this.value});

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
            width: 132,
            child: Text(label, style: ColiTripTypography.bodySmall),
          ),
          Expanded(child: Text(value, style: ColiTripTypography.labelLarge)),
        ],
      ),
    );
  }
}

/// Message clair quand le détail est ouvert sans données (deep link direct).
class _Unavailable extends StatelessWidget {
  const _Unavailable({required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return ColiTripEmptyState(
      icon: LucideIcons.plane,
      title: s.tr('Trajet introuvable', 'Trip not found'),
      message: message,
    );
  }
}
