import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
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

/// En-tête premium à dégradé bleu → cyan (identité ColiGo). Coins bas arrondis,
/// titre fort blanc, sous-titre doux, bouton retour et actions optionnels.
class ColigoGradientHeader extends StatelessWidget {
  const ColigoGradientHeader({
    super.key,
    required this.title,
    this.subtitle,
    this.showBack = false,
    this.actions,
    this.leadingIcon,
    this.trailing,
    this.compact = false,
  });

  final String title;
  final String? subtitle;
  final bool showBack;
  final List<Widget>? actions;
  final IconData? leadingIcon;

  /// Widget riche affiché sous le titre (badges, métriques…).
  final Widget? trailing;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final hasNavRow = showBack || (actions != null && actions!.isNotEmpty);
    return Container(
      width: double.infinity,
      padding: EdgeInsets.fromLTRB(
        20,
        MediaQuery.of(context).padding.top + (compact ? 12 : 18),
        20,
        compact ? 16 : 22,
      ),
      decoration: const BoxDecoration(
        gradient: ColiGoTheme.headerGradient,
        borderRadius: BorderRadius.vertical(bottom: Radius.circular(28)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Barre de navigation : retour **toujours en haut à gauche**, actions
          // à droite. Placement homogène sur tous les écrans.
          if (hasNavRow) ...[
            Row(
              children: [
                if (showBack)
                  _RoundIconButton(
                    icon: LucideIcons.arrowLeft,
                    onTap: () => context.pop(),
                  ),
                const Spacer(),
                if (actions != null)
                  for (final a in actions!) ...[const SizedBox(width: 8), a],
              ],
            ),
            SizedBox(height: compact ? 10 : 14),
          ],
          Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              if (leadingIcon != null) ...[
                Container(
                  padding: const EdgeInsets.all(9),
                  decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha: 0.18),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Icon(leadingIcon, color: Colors.white, size: 20),
                ),
                const SizedBox(width: 12),
              ],
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: TextStyle(
                        color: Colors.white,
                        fontSize: compact ? 20 : 23,
                        fontWeight: FontWeight.w900,
                        letterSpacing: -0.2,
                      ),
                    ),
                    if (subtitle != null) ...[
                      const SizedBox(height: 5),
                      Text(
                        subtitle!,
                        style: TextStyle(
                          color: Colors.white.withValues(alpha: 0.92),
                          fontSize: 13.5,
                          height: 1.35,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ),
          if (trailing != null) ...[
            const SizedBox(height: 16),
            trailing!,
          ],
        ],
      ),
    );
  }
}

/// Bouton icône rond translucide (sur en-tête dégradé).
class _RoundIconButton extends StatelessWidget {
  const _RoundIconButton({required this.icon, required this.onTap});
  final IconData icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.white.withValues(alpha: 0.18),
      shape: const CircleBorder(),
      child: InkWell(
        onTap: onTap,
        customBorder: const CircleBorder(),
        child: Padding(
          padding: const EdgeInsets.all(8),
          child: Icon(icon, color: Colors.white, size: 20),
        ),
      ),
    );
  }
}

/// Action ronde translucide réutilisable dans les `actions` d'un header.
class ColigoHeaderAction extends StatelessWidget {
  const ColigoHeaderAction({super.key, required this.icon, required this.onTap, this.tooltip});
  final IconData icon;
  final VoidCallback onTap;
  final String? tooltip;

  @override
  Widget build(BuildContext context) {
    final button = _RoundIconButton(icon: icon, onTap: onTap);
    return tooltip == null ? button : Tooltip(message: tooltip!, child: button);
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
