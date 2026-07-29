import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../app/theme.dart';
import '../../../shared/format/formatters.dart';
import '../../../shared/i18n/app_strings.dart';
import '../../../shared/models/parcel.dart';
import '../../../shared/ui/coligo_ui.dart';

/// Carte colis réutilisée par « Mes colis » et la marketplace expéditeurs.
class ParcelCard extends StatelessWidget {
  const ParcelCard(
      {super.key, required this.parcel, this.trailing, this.onTap});

  final Parcel parcel;
  final Widget? trailing;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final locale = Localizations.localeOf(context).languageCode;
    final value = Fmt.money(parcel.declaredValueLocal, parcel.declaredValueCurrency);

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
                  child: const Icon(LucideIcons.package,
                      color: ColiGoTheme.primary, size: 21),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    (parcel.title?.isNotEmpty == true)
                        ? parcel.title!
                        : s.navParcels,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 15.5,
                      color: ColiGoTheme.textStrong,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                ColigoStatusBadge.fromStatus(
                    parcel.status, s.statusLabel(parcel.status)),
              ],
            ),
            const SizedBox(height: 12),
            ColigoRouteLine(
              from: Fmt.place(parcel.departureCity, parcel.departureCountry),
              to: Fmt.place(parcel.arrivalCity, parcel.arrivalCountry),
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                _meta(LucideIcons.weight, Fmt.weightKg(parcel.weightKg)),
                if (value != null) ...[
                  const SizedBox(width: 14),
                  _meta(LucideIcons.banknote, value),
                ],
                const Spacer(),
                Text(
                  Fmt.date(parcel.createdAt, locale),
                  style: const TextStyle(
                      color: ColiGoTheme.textMuted, fontSize: 12),
                ),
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
}
