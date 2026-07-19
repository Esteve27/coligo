import 'package:flutter/material.dart';

import '../../app/theme.dart';

/// Écran placeholder premium pour la phase d'architecture (PHASE 65).
///
/// Chaque feature possède son propre écran qui délègue ici en attendant
/// l'implémentation. Rendu cohérent avec le thème (carte blanche arrondie, fond
/// clair, titre sobre).
class PlaceholderScreen extends StatelessWidget {
  const PlaceholderScreen({
    super.key,
    required this.title,
    required this.subtitle,
    this.icon = Icons.dashboard_customize_outlined,
    this.showAppBar = true,
  });

  final String title;
  final String subtitle;
  final IconData icon;
  final bool showAppBar;

  @override
  Widget build(BuildContext context) {
    final body = Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Container(
          constraints: const BoxConstraints(maxWidth: 440),
          padding: const EdgeInsets.all(28),
          decoration: BoxDecoration(
            color: ColiGoTheme.surface,
            borderRadius: BorderRadius.circular(ColiGoTheme.radiusCard),
            border: Border.all(color: ColiGoTheme.border),
            boxShadow: ColiGoTheme.softShadow,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              CircleAvatar(
                radius: 30,
                backgroundColor: const Color(0xFFEAF4FF),
                child: Icon(icon, color: ColiGoTheme.primary, size: 30),
              ),
              const SizedBox(height: 18),
              Text(
                title,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 22,
                  fontWeight: FontWeight.w800,
                  color: ColiGoTheme.textStrong,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                subtitle,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                  color: ColiGoTheme.textMuted,
                  height: 1.5,
                ),
              ),
            ],
          ),
        ),
      ),
    );

    if (!showAppBar) return body;

    return Scaffold(
      appBar: AppBar(title: Text(title)),
      body: body,
    );
  }
}
