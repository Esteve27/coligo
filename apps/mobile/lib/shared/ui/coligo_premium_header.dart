import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/theme.dart';

/// Familles de haut de page **synchronisées** — même géométrie (largeur, radius
/// bas, marges, position du retour, typographie) et **titre toujours centré**
/// horizontalement ET verticalement dans le ruban.
///
/// Le bouton retour et les actions sont **superposés** (Stack) sur la barre de
/// nav : ils ne décalent **jamais** le bloc titre, qui reste parfaitement centré.
/// Aucune icône décorative flottante.
///
/// - [ColigoHeaderKind.list] — **Famille B** (Mes colis / Mes trajets / Messages):
///   grand ruban, pas de retour, titre + sous-titre centrés.
/// - [ColigoHeaderKind.section] — **Famille C** (Portefeuille, Support, KYC,
///   Legal, Notifications, Réservations, formulaires) : ruban cohérent, retour
///   haut-gauche, titre + sous-titre centrés.
/// - [ColigoHeaderKind.marketplace] — **Famille A** (Trouver des voyageurs /
///   expéditeurs) : grand ruban, retour haut-gauche, titre + sous-titre centrés.
enum ColigoHeaderKind { list, section, marketplace }

/// En-tête premium unique de ColiGo (dégradé bleu → cyan, coins bas arrondis).
class ColigoPremiumHeader extends StatelessWidget {
  const ColigoPremiumHeader({
    super.key,
    required this.title,
    this.subtitle,
    this.kind = ColigoHeaderKind.section,
    this.actions,
    this.trailing,
  });

  final String title;
  final String? subtitle;
  final ColigoHeaderKind kind;

  /// Actions rondes à droite de la barre de nav (ex. tout marquer comme lu).
  final List<Widget>? actions;

  /// Contenu riche sous le titre (ex. solde du portefeuille).
  final Widget? trailing;

  bool get _showBack => kind != ColigoHeaderKind.list;

  /// Grand ruban (Familles A & B) : hauteur généreuse et premium. La Famille C
  /// (`section`) reste un peu plus compacte mais **harmonisée**.
  bool get _large => kind != ColigoHeaderKind.section;

  @override
  Widget build(BuildContext context) {
    final topInset = MediaQuery.of(context).padding.top;

    return Container(
      width: double.infinity,
      decoration: BoxDecoration(
        gradient: ColiGoTheme.headerGradient,
        borderRadius: const BorderRadius.vertical(bottom: Radius.circular(28)),
        boxShadow: [
          BoxShadow(
            color: ColiGoTheme.primary.withValues(alpha: 0.22),
            blurRadius: 24,
            offset: const Offset(0, 10),
          ),
        ],
      ),
      child: ClipRRect(
        borderRadius: const BorderRadius.vertical(bottom: Radius.circular(28)),
        child: Stack(
          children: [
            // Texture premium : bulles translucides (non-icônes) qui donnent de
            // la profondeur au ruban, homogènes sur toutes les familles.
            Positioned(right: -36, top: -30, child: _bubble(132)),
            Positioned(left: -30, bottom: -40, child: _bubble(104)),
            Padding(
              padding:
                  EdgeInsets.fromLTRB(20, topInset + 14, 20, _large ? 26 : 20),
              child: _content(context),
            ),
          ],
        ),
      ),
    );
  }

  Widget _bubble(double size) => Container(
        width: size,
        height: size,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: Colors.white.withValues(alpha: 0.08),
        ),
      );

  Widget _content(BuildContext context) {
    final hasActions = actions != null && actions!.isNotEmpty;
    return Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          // Barre de nav — retour à gauche, actions à droite, **superposés**
          // (Stack) pour ne jamais décentrer le titre. Hauteur fixe : géométrie
          // identique entre toutes les familles (même quand la barre est vide).
          SizedBox(
            height: 40,
            child: Stack(
              children: [
                if (_showBack)
                  Align(
                    alignment: Alignment.centerLeft,
                    child: ColigoHeaderIconButton(
                      icon: LucideIcons.arrowLeft,
                      onTap: () => context.pop(),
                    ),
                  ),
                if (hasActions)
                  Align(
                    alignment: Alignment.centerRight,
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        for (var i = 0; i < actions!.length; i++) ...[
                          if (i > 0) const SizedBox(width: 8),
                          actions![i],
                        ],
                      ],
                    ),
                  ),
              ],
            ),
          ),
          // Bloc titre — centré horizontalement (Center) ET verticalement
          // (minHeight) dans le ruban. Aucune icône décorative.
          ConstrainedBox(
            constraints: BoxConstraints(minHeight: _large ? 84 : 52),
            child: Center(child: _titleBlock()),
          ),
          if (trailing != null) ...[
            const SizedBox(height: 16),
            SizedBox(width: double.infinity, child: trailing!),
          ],
        ],
    );
  }

  Widget _titleBlock() {
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        Text(
          title,
          textAlign: TextAlign.center,
          style: const TextStyle(
            color: Colors.white,
            fontSize: 22,
            fontWeight: FontWeight.w900,
            letterSpacing: -0.3,
          ),
        ),
        if (subtitle != null) ...[
          const SizedBox(height: 6),
          ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 320),
            child: Text(
              subtitle!,
              textAlign: TextAlign.center,
              style: TextStyle(
                color: Colors.white.withValues(alpha: 0.92),
                fontSize: 13,
                height: 1.35,
                fontWeight: FontWeight.w500,
              ),
            ),
          ),
        ],
      ],
    );
  }
}

/// Bouton icône rond translucide sur en-tête dégradé (retour, actions).
class ColigoHeaderIconButton extends StatelessWidget {
  const ColigoHeaderIconButton({
    super.key,
    required this.icon,
    required this.onTap,
    this.tooltip,
  });

  final IconData icon;
  final VoidCallback onTap;
  final String? tooltip;

  @override
  Widget build(BuildContext context) {
    final button = Material(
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
    return tooltip == null ? button : Tooltip(message: tooltip!, child: button);
  }
}
