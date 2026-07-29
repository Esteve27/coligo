import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/theme.dart';
import '../../shared/format/formatters.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/models/parcel.dart';
import '../../shared/ui/coligo_ui.dart';

/// Détail d'un colis — **lecture seule**. Le colis est fourni via
/// `GoRouter.extra` (déjà chargé par « Mes colis » / marketplace) : **aucun
/// endpoint `GET /parcels/:id` n'est appelé** (le backend n'en expose pas de
/// dédié côté mobile). Si l'objet est absent (deep link direct), un message
/// clair invite à revenir à la liste.
class ParcelDetailScreen extends StatelessWidget {
  const ParcelDetailScreen({super.key, required this.parcelId, this.parcel});

  final String parcelId;
  final Parcel? parcel;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final p = parcel;
    final title = (p?.title?.isNotEmpty == true) ? p!.title! : s.navParcels;

    return Scaffold(
      body: Column(
        children: [
          ColigoPremiumHeader(
            title: title,
            subtitle: s.tr('Détail du colis', 'Parcel detail'),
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
    );
  }
}

class _ParcelBody extends StatelessWidget {
  const _ParcelBody({required this.parcel});
  final Parcel parcel;

  String _categoryLabel(AppStrings s, String? key) {
    switch (key) {
      case 'documents':
        return s.tr('Documents', 'Documents');
      case 'clothes':
        return s.tr('Vêtements', 'Clothes');
      case 'electronics':
        return s.tr('Électronique', 'Electronics');
      case 'food':
        return s.tr('Alimentaire', 'Food');
      case 'gift':
        return s.tr('Cadeau', 'Gift');
      case 'other':
        return s.tr('Autre', 'Other');
      default:
        return (key == null || key.isEmpty) ? '—' : key;
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final locale = Localizations.localeOf(context).languageCode;
    final p = parcel;
    final value = Fmt.money(p.declaredValueLocal, p.declaredValueCurrency);
    final hasDescription = p.description?.isNotEmpty == true;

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
                    child: const Icon(LucideIcons.package,
                        color: ColiGoTheme.primary, size: 23),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      _categoryLabel(s, p.category),
                      style: const TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 13.5,
                        color: ColiGoTheme.textMuted,
                      ),
                    ),
                  ),
                  ColigoStatusBadge.fromStatus(
                      p.status, s.statusLabel(p.status)),
                ],
              ),
              const SizedBox(height: 14),
              ColigoRouteLine(
                from: Fmt.place(p.departureCity, p.departureCountry),
                to: Fmt.place(p.arrivalCity, p.arrivalCountry),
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
                  s.tr('Caractéristiques', 'Characteristics')),
              const SizedBox(height: 12),
              _DetailRow(label: s.category, value: _categoryLabel(s, p.category)),
              _DetailRow(label: s.weightKgLabel, value: Fmt.weightKg(p.weightKg)),
              _DetailRow(
                label: s.declaredValue,
                value: value ?? s.tr('Non renseignée', 'Not provided'),
              ),
              _DetailRow(
                label: s.tr('Créé le', 'Created on'),
                value: Fmt.date(p.createdAt, locale),
              ),
            ],
          ),
        ),
        if (hasDescription) ...[
          const SizedBox(height: 12),
          ColigoSectionCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                ColigoFieldSectionLabel(s.description),
                const SizedBox(height: 10),
                Text(
                  p.description!,
                  style: const TextStyle(
                    color: ColiGoTheme.textStrong,
                    fontSize: 13.5,
                    height: 1.5,
                  ),
                ),
              ],
            ),
          ),
        ],
        const SizedBox(height: 14),
        ColigoInfoBanner(
          text: s.tr(
            'Le destinataire et son contact sont saisis à la création et gérés côté sécurité ; ils ne sont pas affichés ici.',
            'The recipient and their contact are set at creation and handled by security; they are not shown here.',
          ),
        ),
      ],
    );
  }
}

/// Ligne label / valeur alignée (réutilisée dans les cartes de détail).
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
              child: const Icon(LucideIcons.packageX,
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
