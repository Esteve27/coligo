import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../shared/design_system/colitrip_design_system.dart';
import '../../../shared/format/formatters.dart';
import '../../../shared/i18n/app_strings.dart';
import '../../../shared/models/parcel.dart';
import '../../../shared/status/status_tone.dart';

/// Carte colis « Ligne claire » (PHASE 91-D) — objet métier tangible :
/// `ColiTripObjectCard` + `ColiTripRouteLine` + `ColiTripStatusBadge`. Carte
/// entière cliquable, Semantics complète, aucune couleur codée en dur.
///
/// Réutilisée par « Mes colis » et la marketplace expéditeurs. Le cyan
/// n'apparaît que pour un mouvement réel (colis en transit).
class ParcelCard extends StatelessWidget {
  const ParcelCard(
      {super.key, required this.parcel, this.trailing, this.onTap});

  final Parcel parcel;
  final Widget? trailing;
  final VoidCallback? onTap;

  static const _inTransit = {'picked_up', 'in_transit', 'in_progress'};

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final locale = Localizations.localeOf(context).languageCode;
    final title =
        (parcel.title?.trim().isNotEmpty == true) ? parcel.title!.trim() : s.navParcels;
    final statusText = s.statusLabel(parcel.status);
    final moving = _inTransit.contains(parcel.status);

    return Padding(
      padding: const EdgeInsets.only(bottom: ColiTripSpacing.s12),
      child: ColiTripObjectCard(
        onTap: onTap,
        semanticLabel: '$title · '
            '${parcel.departureCity ?? parcel.departureCountry ?? ''} → '
            '${parcel.arrivalCity ?? parcel.arrivalCountry ?? ''} · $statusText',
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Text(
                    title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: ColiTripTypography.cardTitle,
                  ),
                ),
                const SizedBox(width: ColiTripSpacing.s8),
                ColiTripStatusBadge(
                  label: statusText,
                  tone: statusTone(parcel.status),
                ),
              ],
            ),
            const SizedBox(height: ColiTripSpacing.s16),
            ColiTripRouteLine(
              points: [
                ColiTripRoutePoint(
                  label: parcel.departureCity ?? parcel.departureCountry ?? '—',
                  sublabel:
                      parcel.departureCity != null ? parcel.departureCountry : null,
                  state: moving
                      ? ColiTripNodeState.done
                      : ColiTripNodeState.active,
                ),
                ColiTripRoutePoint(
                  label: parcel.arrivalCity ?? parcel.arrivalCountry ?? '—',
                  sublabel:
                      parcel.arrivalCity != null ? parcel.arrivalCountry : null,
                  state: moving
                      ? ColiTripNodeState.active
                      : ColiTripNodeState.future,
                ),
              ],
            ),
            const SizedBox(height: ColiTripSpacing.s16),
            Row(
              children: [
                _Meta(icon: LucideIcons.weight, text: Fmt.weightKg(parcel.weightKg)),
                const SizedBox(width: ColiTripSpacing.s16),
                Expanded(
                  child: _Meta(
                    icon: LucideIcons.tag,
                    text: s.parcelCategoryLabel(parcel.category),
                  ),
                ),
                const SizedBox(width: ColiTripSpacing.s8),
                Text(
                  Fmt.date(parcel.createdAt, locale),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: ColiTripTypography.caption,
                ),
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

/// Métadonnée compacte : petite icône neutre + texte secondaire.
class _Meta extends StatelessWidget {
  const _Meta({required this.icon, required this.text});

  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: ColiTripIconSizes.inline, color: ColiTripColors.inkTertiary),
        const SizedBox(width: ColiTripSpacing.s4),
        Flexible(
          child: Text(
            text,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: ColiTripTypography.bodySmall,
          ),
        ),
      ],
    );
  }
}
