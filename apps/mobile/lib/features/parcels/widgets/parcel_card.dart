import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../app/theme.dart';
import '../../../shared/format/formatters.dart';
import '../../../shared/i18n/app_strings.dart';
import '../../../shared/models/parcel.dart';
import '../../../shared/widgets/status_chip.dart';

/// Carte colis réutilisée par « Mes colis » et la marketplace expéditeurs.
class ParcelCard extends StatelessWidget {
  const ParcelCard({super.key, required this.parcel, this.trailing});

  final Parcel parcel;

  /// Widget d'action optionnel (ex. bouton « Voir détails »).
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final locale = Localizations.localeOf(context).languageCode;
    final value = Fmt.money(parcel.declaredValueLocal, parcel.declaredValueCurrency);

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
                    (parcel.title?.isNotEmpty == true)
                        ? parcel.title!
                        : s.navParcels,
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 16,
                      color: ColiGoTheme.textStrong,
                    ),
                  ),
                ),
                StatusChip(
                  status: parcel.status,
                  label: s.statusLabel(parcel.status),
                ),
              ],
            ),
            if (parcel.description?.isNotEmpty == true) ...[
              const SizedBox(height: 6),
              Text(
                parcel.description!,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  color: ColiGoTheme.textMuted,
                  fontSize: 13,
                ),
              ),
            ],
            const SizedBox(height: 12),
            _Line(
              icon: LucideIcons.mapPin,
              text: Fmt.route(parcel.departureCity, parcel.departureCountry,
                  parcel.arrivalCity, parcel.arrivalCountry),
            ),
            const SizedBox(height: 6),
            Row(
              children: [
                _Meta(icon: LucideIcons.weight, text: Fmt.weightKg(parcel.weightKg)),
                if (value != null) ...[
                  const SizedBox(width: 16),
                  _Meta(icon: LucideIcons.banknote, text: value),
                ],
                const Spacer(),
                Text(
                  Fmt.date(parcel.createdAt, locale),
                  style: const TextStyle(
                    color: ColiGoTheme.textMuted,
                    fontSize: 12,
                  ),
                ),
              ],
            ),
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

class _Line extends StatelessWidget {
  const _Line({required this.icon, required this.text});
  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 16, color: ColiGoTheme.primary),
        const SizedBox(width: 8),
        Expanded(
          child: Text(
            text,
            style: const TextStyle(
              color: ColiGoTheme.textStrong,
              fontSize: 13,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      ],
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
