import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/theme.dart';
import 'coligo_buttons.dart';

/// État vide premium : halo dégradé + icône, titre, sous-titre, CTA optionnel,
/// et **carte explicative** optionnelle ([hint]) pour éviter une grande zone
/// vide. Aligné haut (proche du header) plutôt que centré.
class ColigoEmptyState extends StatelessWidget {
  const ColigoEmptyState({
    super.key,
    required this.icon,
    required this.title,
    required this.subtitle,
    this.actionLabel,
    this.onAction,
    this.hint,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final String? actionLabel;
  final VoidCallback? onAction;

  /// Courte note pédagogique affichée dans une carte légère sous le CTA.
  final String? hint;

  @override
  Widget build(BuildContext context) {
    // Aligné haut (proche du header) → moins « perdu » dans le vide.
    return Align(
      alignment: const Alignment(0, -0.55),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(28, 24, 28, 24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 92,
              height: 92,
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    ColiGoTheme.primary.withValues(alpha: 0.12),
                    ColiGoTheme.secondary.withValues(alpha: 0.12),
                  ],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                shape: BoxShape.circle,
              ),
              child: Icon(icon, color: ColiGoTheme.primary, size: 40),
            ),
            const SizedBox(height: 20),
            Text(
              title,
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontSize: 19,
                fontWeight: FontWeight.w800,
                color: ColiGoTheme.textStrong,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              subtitle,
              textAlign: TextAlign.center,
              style: const TextStyle(
                color: ColiGoTheme.textMuted,
                fontSize: 14,
                height: 1.5,
              ),
            ),
            if (actionLabel != null && onAction != null) ...[
              const SizedBox(height: 22),
              ColigoPrimaryButton(label: actionLabel!, onPressed: onAction),
            ],
            if (hint != null) ...[
              const SizedBox(height: 20),
              _HintCard(text: hint!),
            ],
          ],
        ),
      ),
    );
  }
}

/// Petite carte explicative sous un état vide (icône ampoule + texte doux).
class _HintCard extends StatelessWidget {
  const _HintCard({required this.text});
  final String text;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: ColiGoTheme.surface,
        borderRadius: BorderRadius.circular(ColiGoTheme.radiusCard),
        border: Border.all(color: ColiGoTheme.border),
        boxShadow: ColiGoTheme.cardShadow,
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 34,
            height: 34,
            decoration: BoxDecoration(
              color: ColiGoTheme.primary.withValues(alpha: 0.10),
              borderRadius: BorderRadius.circular(10),
            ),
            child: const Icon(LucideIcons.lightbulb,
                size: 17, color: ColiGoTheme.primary),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              text,
              style: const TextStyle(
                color: ColiGoTheme.textMuted,
                fontSize: 12.5,
                height: 1.45,
                fontWeight: FontWeight.w500,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
