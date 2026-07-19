import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/theme.dart';

/// Carte blanche arrondie standard (bordure bleu pâle + ombre douce).
class ColigoSectionCard extends StatelessWidget {
  const ColigoSectionCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(18),
    this.onTap,
  });

  final Widget child;
  final EdgeInsets padding;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final content = Container(
      width: double.infinity,
      padding: padding,
      decoration: BoxDecoration(
        color: ColiGoTheme.surface,
        borderRadius: BorderRadius.circular(ColiGoTheme.radiusCard),
        border: Border.all(color: ColiGoTheme.border),
        boxShadow: ColiGoTheme.cardShadow,
      ),
      child: child,
    );
    if (onTap == null) return content;
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(ColiGoTheme.radiusCard),
        child: content,
      ),
    );
  }
}

/// Grande carte d'action (icône ronde tintée, titre, sous-titre, chevron).
/// Reprend les cartes « action » de l'accueil web.
class ColigoActionCard extends StatelessWidget {
  const ColigoActionCard({
    super.key,
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.onTap,
    this.iconColor = ColiGoTheme.primary,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;
  final Color iconColor;

  @override
  Widget build(BuildContext context) {
    return ColigoSectionCard(
      onTap: onTap,
      child: Row(
        children: [
          Container(
            width: 50,
            height: 50,
            decoration: BoxDecoration(
              color: iconColor.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(15),
            ),
            child: Icon(icon, color: iconColor, size: 24),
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
                    fontSize: 15.5,
                    color: ColiGoTheme.textStrong,
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  subtitle,
                  style: const TextStyle(
                    fontSize: 12.5,
                    color: ColiGoTheme.textMuted,
                    height: 1.35,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          const Icon(LucideIcons.chevronRight,
              color: ColiGoTheme.textMuted, size: 20),
        ],
      ),
    );
  }
}

/// Tuile compacte type liste (icône tintée + titre + chevron), pour les menus
/// (page Compte). Coins arrondis, séparateur intégré possible.
class ColigoListTileCard extends StatelessWidget {
  const ColigoListTileCard({
    super.key,
    required this.icon,
    required this.label,
    required this.onTap,
    this.iconColor = ColiGoTheme.primary,
    this.trailing,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final Color iconColor;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(ColiGoTheme.radiusSm),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 11),
          child: Row(
            children: [
              Container(
                width: 38,
                height: 38,
                decoration: BoxDecoration(
                  color: iconColor.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(11),
                ),
                child: Icon(icon, color: iconColor, size: 19),
              ),
              const SizedBox(width: 13),
              Expanded(
                child: Text(
                  label,
                  style: const TextStyle(
                    fontWeight: FontWeight.w700,
                    fontSize: 14.5,
                    color: ColiGoTheme.textStrong,
                  ),
                ),
              ),
              trailing ??
                  const Icon(LucideIcons.chevronRight,
                      color: ColiGoTheme.textMuted, size: 18),
            ],
          ),
        ),
      ),
    );
  }
}

/// Petite carte métrique (valeur forte + libellé + icône), pour le wallet.
class ColigoMetricCard extends StatelessWidget {
  const ColigoMetricCard({
    super.key,
    required this.label,
    required this.value,
    required this.icon,
    this.iconColor = ColiGoTheme.primary,
  });

  final String label;
  final String value;
  final IconData icon;
  final Color iconColor;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(15),
      decoration: BoxDecoration(
        color: ColiGoTheme.surface,
        borderRadius: BorderRadius.circular(ColiGoTheme.radiusCard),
        border: Border.all(color: ColiGoTheme.border),
        boxShadow: ColiGoTheme.cardShadow,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 34,
            height: 34,
            decoration: BoxDecoration(
              color: iconColor.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(icon, size: 17, color: iconColor),
          ),
          const SizedBox(height: 12),
          Text(
            value,
            style: const TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.w900,
              color: ColiGoTheme.textStrong,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            label,
            style: const TextStyle(color: ColiGoTheme.textMuted, fontSize: 12),
          ),
        ],
      ),
    );
  }
}
