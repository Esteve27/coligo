import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../shared/design_system/colitrip_design_system.dart';
import '../../shared/format/formatters.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/models/parcel.dart';
import '../../shared/status/status_tone.dart';

/// Détail d'un colis (PHASE 91-D) — **lecture seule**, refonte « Ligne claire ».
///
/// Le colis est fourni via `GoRouter.extra` (déjà chargé par « Mes colis » /
/// marketplace) : aucun endpoint `GET /parcels/:id` (le backend n'en expose pas
/// côté mobile). Sans données (deep link direct), un message clair invite à
/// revenir à la liste. **Aucune action métier inventée** : le mobile n'expose
/// ni édition ni suppression de colis ; l'immuabilité une fois engagé est
/// expliquée plutôt qu'un bouton inutilisable.
class ParcelDetailScreen extends StatelessWidget {
  const ParcelDetailScreen({super.key, required this.parcelId, this.parcel});

  final String parcelId;
  final Parcel? parcel;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final p = parcel;
    final title = (p?.title?.trim().isNotEmpty == true) ? p!.title!.trim() : s.navParcels;

    return Scaffold(
      backgroundColor: ColiTripColors.appBackground,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            ColiTripScreenHeader(
              title: title,
              subtitle: s.tr('Détail du colis', 'Parcel detail'),
              onBack: () => context.pop(),
            ),
            Expanded(
              child: p == null
                  ? _Unavailable(
                      message: s.tr(
                        'Détails indisponibles. Revenez à la liste de vos colis.',
                        'Details unavailable. Go back to your parcels list.',
                      ),
                    )
                  : _ParcelBody(parcel: p),
            ),
          ],
        ),
      ),
    );
  }
}

class _ParcelBody extends StatelessWidget {
  const _ParcelBody({required this.parcel});

  final Parcel parcel;

  static const _engagedExcluded = {'published', 'draft'};

  bool get _engaged {
    final st = parcel.status;
    return st != null && st.isNotEmpty && !_engagedExcluded.contains(st);
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final locale = Localizations.localeOf(context).languageCode;
    final p = parcel;
    final value = Fmt.money(p.declaredValueLocal, p.declaredValueCurrency);
    final hasDescription = p.description?.trim().isNotEmpty == true;
    final moving = statusTone(p.status) == ColiTripTone.progress;

    return ListView(
      padding: const EdgeInsets.fromLTRB(
        ColiTripSpacing.screenHMargin,
        ColiTripSpacing.s16,
        ColiTripSpacing.screenHMargin,
        ColiTripSpacing.s32,
      ),
      children: [
        // A + B — identité de l'objet : catégorie, statut, route.
        ColiTripObjectCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      s.parcelCategoryLabel(p.category),
                      style: ColiTripTypography.labelLarge,
                    ),
                  ),
                  const SizedBox(width: ColiTripSpacing.s8),
                  ColiTripStatusBadge(
                    label: s.statusLabel(p.status),
                    tone: statusTone(p.status),
                  ),
                ],
              ),
              const SizedBox(height: ColiTripSpacing.s16),
              ColiTripRouteLine(
                orientation: Axis.vertical,
                points: [
                  ColiTripRoutePoint(
                    label: p.departureCity ?? p.departureCountry ?? '—',
                    sublabel: p.departureCity != null ? p.departureCountry : null,
                    state: moving
                        ? ColiTripNodeState.done
                        : ColiTripNodeState.active,
                  ),
                  ColiTripRoutePoint(
                    label: p.arrivalCity ?? p.arrivalCountry ?? '—',
                    sublabel: p.arrivalCity != null ? p.arrivalCountry : null,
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

        // C — caractéristiques (section, pas une carte).
        ColiTripSection(
          title: s.parcelCharacteristics,
          child: Column(
            children: [
              _DetailRow(label: s.category, value: s.parcelCategoryLabel(p.category)),
              _DetailRow(label: s.weightKgLabel, value: Fmt.weightKg(p.weightKg)),
              _DetailRow(
                label: s.declaredValue,
                value: value ?? s.tr('Non renseignée', 'Not provided'),
              ),
              _DetailRow(
                label: s.parcelCreatedOn,
                value: Fmt.date(p.createdAt, locale),
              ),
            ],
          ),
        ),

        // D — description (si fournie).
        if (hasDescription) ...[
          const SizedBox(height: ColiTripSpacing.s24),
          ColiTripSection(
            title: s.description,
            child: Text(p.description!.trim(), style: ColiTripTypography.bodyLarge),
          ),
        ],

        // F/G — prochaines étapes + immuabilité, action contextuelle unique.
        const SizedBox(height: ColiTripSpacing.s24),
        if (_engaged) ...[
          ColiTripBanner.info(s.parcelEngagedNote),
          const SizedBox(height: ColiTripSpacing.s16),
          ColiTripSecondaryButton(
            label: s.viewMyBookings,
            icon: LucideIcons.calendarCheck,
            onPressed: () => context.push('/bookings'),
          ),
        ] else
          ColiTripBanner.info(s.parcelPublishedNote),

        // E — confidentialité du destinataire (règle inchangée).
        const SizedBox(height: ColiTripSpacing.s16),
        ColiTripBanner(
          message: s.parcelRecipientDetailNote,
          tone: ColiTripTone.neutral,
          icon: LucideIcons.shieldCheck,
          title: s.recipientHiddenFromTravelers,
        ),
      ],
    );
  }
}

/// Ligne label / valeur (lecture seule), alignée et tolérante aux noms longs.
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
          Expanded(
            child: Text(value, style: ColiTripTypography.labelLarge),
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
    final s = AppStrings.of(context);
    return ColiTripEmptyState(
      icon: LucideIcons.packageX,
      title: s.tr('Colis introuvable', 'Parcel not found'),
      message: message,
    );
  }
}
