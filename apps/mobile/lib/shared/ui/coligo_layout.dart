import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/theme.dart';

/// Centre le contenu et **borne sa largeur** (lisibilité desktop Chrome / grande
/// tablette) sans casser le rendu mobile. Utilisé globalement via le `builder`
/// de `MaterialApp` — voir `ColiGoApp`.
class ResponsiveCenter extends StatelessWidget {
  const ResponsiveCenter({
    super.key,
    required this.child,
    this.maxWidth = ColiGoTheme.maxContentWidth,
  });

  final Widget child;
  final double maxWidth;

  @override
  Widget build(BuildContext context) {
    return Align(
      alignment: Alignment.topCenter,
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: maxWidth),
        child: child,
      ),
    );
  }
}

/// En-tête dégradé des écrans d'authentification (logo + titre + sous-titre).
class ColigoAuthHeader extends StatelessWidget {
  const ColigoAuthHeader({
    super.key,
    required this.title,
    required this.subtitle,
    this.icon = LucideIcons.package,
  });

  final String title;
  final String subtitle;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: EdgeInsets.fromLTRB(
          24, MediaQuery.of(context).padding.top + 40, 24, 36),
      decoration: const BoxDecoration(
        gradient: ColiGoTheme.headerGradient,
        borderRadius: BorderRadius.vertical(bottom: Radius.circular(30)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 54,
            height: 54,
            decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: 0.2),
              borderRadius: BorderRadius.circular(16),
            ),
            child: Icon(icon, color: Colors.white, size: 28),
          ),
          const SizedBox(height: 18),
          Text(
            title,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 25,
              fontWeight: FontWeight.w900,
              letterSpacing: -0.3,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            subtitle,
            style: TextStyle(
              color: Colors.white.withValues(alpha: 0.92),
              fontSize: 14,
              height: 1.35,
            ),
          ),
        ],
      ),
    );
  }
}

/// Libellé de section de **formulaire** : barre d'accent dégradé + texte fort.
/// Rend les groupes de champs plus lisibles (moins « formulaire brut »).
class ColigoFieldSectionLabel extends StatelessWidget {
  const ColigoFieldSectionLabel(this.text, {super.key});
  final String text;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Container(
          width: 3.5,
          height: 16,
          decoration: BoxDecoration(
            gradient: ColiGoTheme.headerGradient,
            borderRadius: BorderRadius.circular(2),
          ),
        ),
        const SizedBox(width: 9),
        Text(
          text,
          style: const TextStyle(
            fontSize: 13.5,
            fontWeight: FontWeight.w800,
            color: ColiGoTheme.textStrong,
            letterSpacing: 0.2,
          ),
        ),
      ],
    );
  }
}

/// Titre de section (petit label fort au-dessus d'un groupe).
class ColigoSectionTitle extends StatelessWidget {
  const ColigoSectionTitle(this.text, {super.key, this.padding});
  final String text;
  final EdgeInsets? padding;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: padding ?? const EdgeInsets.only(bottom: 10, top: 4),
      child: Text(
        text.toUpperCase(),
        style: const TextStyle(
          fontSize: 12,
          fontWeight: FontWeight.w800,
          color: ColiGoTheme.textMuted,
          letterSpacing: 0.8,
        ),
      ),
    );
  }
}
