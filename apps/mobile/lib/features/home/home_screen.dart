import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/theme.dart';
import '../../shared/i18n/app_strings.dart';

/// Accueil — **compte unique**. Deux faces d'un même échange, jamais deux
/// comptes. Actions : trouver des voyageurs / expéditeurs, envoyer un colis,
/// publier un trajet.
class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);

    return Scaffold(
      appBar: AppBar(title: const Text('ColiGo')),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          // Badge relationnel marketplace (jamais un type de compte).
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
            decoration: BoxDecoration(
              color: const Color(0xFFEAF4FF),
              borderRadius: BorderRadius.circular(ColiGoTheme.radiusPill),
            ),
            child: Text(
              s.tr('Voyageur - Expéditeur', 'Traveler - Sender'),
              style: const TextStyle(
                fontWeight: FontWeight.w900,
                color: ColiGoTheme.primary,
                fontSize: 12,
              ),
            ),
          ),
          const SizedBox(height: 16),
          Text(
            s.tr(
              'Envoyez des colis, publiez des trajets.',
              'Send parcels, publish trips.',
            ),
            style: const TextStyle(
              fontSize: 24,
              fontWeight: FontWeight.w800,
              color: ColiGoTheme.textStrong,
              height: 1.2,
            ),
          ),
          const SizedBox(height: 20),
          _PrimaryAction(
            icon: LucideIcons.navigation,
            title: s.findTravelers,
            subtitle: s.tr(
              'Consultez les trajets disponibles pour votre colis.',
              'Browse available trips for your parcel.',
            ),
            onTap: () => context.push('/travelers'),
          ),
          const SizedBox(height: 12),
          _PrimaryAction(
            icon: LucideIcons.package,
            title: s.findSenders,
            subtitle: s.tr(
              'Trouvez des colis compatibles avec vos trajets.',
              'Find parcels matching your trips.',
            ),
            onTap: () => context.push('/senders'),
          ),
          const SizedBox(height: 20),
          Row(
            children: [
              Expanded(
                child: FilledButton.icon(
                  onPressed: () => context.push('/parcels/new'),
                  icon: const Icon(LucideIcons.package, size: 18),
                  label: Text(s.sendParcel),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: () => context.push('/trips/new'),
                  icon: const Icon(LucideIcons.navigation, size: 18),
                  label: Text(s.publishTrip),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _PrimaryAction extends StatelessWidget {
  const _PrimaryAction({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: BorderRadius.circular(ColiGoTheme.radiusCard),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(18),
        decoration: BoxDecoration(
          color: ColiGoTheme.surface,
          borderRadius: BorderRadius.circular(ColiGoTheme.radiusCard),
          border: Border.all(color: ColiGoTheme.border),
          boxShadow: ColiGoTheme.softShadow,
        ),
        child: Row(
          children: [
            CircleAvatar(
              radius: 24,
              backgroundColor: const Color(0xFFEAF4FF),
              child: Icon(icon, color: ColiGoTheme.primary),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 15,
                      color: ColiGoTheme.textStrong,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    subtitle,
                    style: const TextStyle(
                      fontSize: 12.5,
                      color: ColiGoTheme.textMuted,
                      height: 1.4,
                    ),
                  ),
                ],
              ),
            ),
            const Icon(LucideIcons.chevronRight, color: ColiGoTheme.textMuted),
          ],
        ),
      ),
    );
  }
}
