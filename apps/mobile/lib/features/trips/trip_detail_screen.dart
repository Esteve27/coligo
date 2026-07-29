import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../shared/format/formatters.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/models/trip.dart';
import '../../shared/ui/coligo_ui.dart';

/// Détail d'un trajet — **lecture seule**. Le trajet est fourni via
/// `GoRouter.extra` (déjà chargé par « Mes trajets » / marketplace) : **aucun
/// endpoint `GET /trips/:id` n'est appelé**. Rappel KYC affiché si l'identité de
/// l'utilisateur n'est pas encore vérifiée (la publication de trajets l'exige).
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
      body: Column(
        children: [
          ColigoPremiumHeader(
            title: s.navTrips,
            subtitle: s.tr('Détail du trajet', 'Trip detail'),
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
    );
  }
}

class _TripBody extends StatelessWidget {
  const _TripBody({required this.trip, required this.verified});
  final Trip trip;
  final bool verified;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final locale = Localizations.localeOf(context).languageCode;
    final t = trip;
    final price = Fmt.money(t.pricePerKgUsd, 'USD');

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 18, 16, 28),
      children: [
        ColigoSectionCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    width: 46,
                    height: 46,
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
                        color: ColiGoTheme.primary, size: 23),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      t.travelerName ?? s.navTrips,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: 14.5,
                        color: ColiGoTheme.textStrong,
                      ),
                    ),
                  ),
                  ColigoStatusBadge.fromStatus(
                      t.status, s.statusLabel(t.status)),
                ],
              ),
              const SizedBox(height: 14),
              ColigoRouteLine(
                from: Fmt.place(t.departureCity, t.departureCountry),
                to: Fmt.place(t.arrivalCity, t.arrivalCountry),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        ColigoSectionCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              ColigoFieldSectionLabel(
                  s.tr('Dates & capacité', 'Dates & capacity')),
              const SizedBox(height: 12),
              _DetailRow(
                label: s.departureDate,
                value: Fmt.date(t.departureDate, locale),
              ),
              _DetailRow(
                label: s.arrivalDate,
                value: Fmt.date(t.arrivalDate, locale),
              ),
              _DetailRow(
                label: s.availableWeight,
                value: Fmt.weightKg(t.availableWeightKg),
              ),
              _DetailRow(
                label: s.pricePerKg,
                value: price != null
                    ? '$price/kg'
                    : s.tr('Tarif ColiTrip par défaut', 'Default ColiTrip rate'),
              ),
            ],
          ),
        ),
        if (!verified) ...[
          const SizedBox(height: 14),
          ColigoInfoBanner(
            tone: ColigoBannerTone.warning,
            text: s.tr(
              'La publication de trajets requiert une identité vérifiée.',
              'Publishing trips requires a verified identity.',
            ),
          ),
          const SizedBox(height: 12),
          ColigoSecondaryButton(
            label: s.verifyIdentity,
            icon: LucideIcons.shieldCheck,
            onPressed: () => context.push('/kyc'),
          ),
        ],
      ],
    );
  }
}

/// Ligne label / valeur alignée.
class _DetailRow extends StatelessWidget {
  const _DetailRow({required this.label, required this.value});
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 128,
            child: Text(
              label,
              style: const TextStyle(color: ColiGoTheme.textMuted, fontSize: 13),
            ),
          ),
          Expanded(
            child: Text(
              value,
              style: const TextStyle(
                color: ColiGoTheme.textStrong,
                fontSize: 13.5,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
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
    return Align(
      alignment: const Alignment(0, -0.4),
      child: Padding(
        padding: const EdgeInsets.all(28),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 84,
              height: 84,
              decoration: const BoxDecoration(
                color: ColiGoTheme.tintBlue,
                shape: BoxShape.circle,
              ),
              child: const Icon(LucideIcons.plane,
                  color: ColiGoTheme.primary, size: 34),
            ),
            const SizedBox(height: 18),
            Text(
              message,
              textAlign: TextAlign.center,
              style: const TextStyle(
                color: ColiGoTheme.textMuted,
                fontSize: 14,
                height: 1.5,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
