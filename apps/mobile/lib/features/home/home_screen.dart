import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../app/shell_controller.dart';
import '../../app/theme.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/ui/coligo_ui.dart';
import '../notifications/notification_providers.dart';

/// Accueil — **reproduction fidèle de la maquette de référence** :
/// top bar (logo + notifications + avatar), hero clair (salutation, titre,
/// gage de confiance, sélecteur Expéditeur/Voyageur, visuel aérien), deux
/// grandes cartes d'action à dégradé, marketplace en deux colonnes, accès
/// rapides et bandeau KYC. Style web ColiGo (bleu → cyan, cartes claires).
class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final user = ref.watch(sessionProvider).user;

    return Scaffold(
      backgroundColor: ColiGoTheme.scaffoldBg,
      body: SafeArea(
        bottom: false,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 28),
          children: [
            const _TopBar(),
            const SizedBox(height: 16),
            _HeroCard(firstName: user?.firstName ?? ''),
            const SizedBox(height: 20),
            IntrinsicHeight(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Expanded(
                    child: _BigActionCard(
                      illustration: const _BoxGlassArt(),
                      title: s.sendParcel,
                      subtitle:
                          s.tr('Expédiez en toute sérénité', 'Ship with peace of mind'),
                      gradient: const [Color(0xFF2F80ED), Color(0xFF56A5F5)],
                      onTap: () => context.push('/parcels/new'),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _BigActionCard(
                      illustration: const _PlaneGlassArt(),
                      title: s.publishTrip,
                      subtitle: s.tr(
                          'Partagez votre prochain voyage', 'Share your next trip'),
                      gradient: const [Color(0xFF29B6D8), Color(0xFF4FD6E0)],
                      onTap: () => context.push('/trips/new'),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 26),
            _HomeSectionTitle(s.tr('Marketplace', 'Marketplace')),
            const SizedBox(height: 12),
            IntrinsicHeight(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Expanded(
                    child: _MarketCard(
                      icon: LucideIcons.navigation,
                      iconColor: ColiGoTheme.primary,
                      title: s.tr('Trouver des\nvoyageurs', 'Find\ntravelers'),
                      subtitle: s.tr('Consultez les trajets disponibles',
                          'Browse available trips'),
                      onTap: () => context.push('/travelers'),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _MarketCard(
                      icon: LucideIcons.package,
                      iconColor: ColiGoTheme.secondary,
                      title: s.tr('Trouver des\nexpéditeurs', 'Find\nsenders'),
                      subtitle: s.tr('Trouvez des colis compatibles',
                          'Find matching parcels'),
                      onTap: () => context.push('/senders'),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 26),
            _HomeSectionTitle(s.tr('Accès rapides', 'Quick access')),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: _QuickTile(
                    icon: LucideIcons.calendarCheck,
                    label: s.bookings,
                    onTap: () => context.push('/bookings'),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: _QuickTile(
                    icon: LucideIcons.wallet,
                    label: s.wallet,
                    color: ColiGoTheme.secondary,
                    onTap: () => context.push('/wallet'),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: _QuickTile(
                    icon: LucideIcons.messageSquare,
                    label: s.navMessages,
                    onTap: () => ref.read(shellTabProvider.notifier).state = 3,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: _QuickTile(
                    icon: LucideIcons.headset,
                    label: s.support,
                    color: ColiGoTheme.accent,
                    onTap: () => context.push('/support'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 22),
            _KycCard(verified: user?.isKycVerified ?? false),
          ],
        ),
      ),
    );
  }
}

/// Top bar blanche : logo ColiGo à gauche, notifications (pastille) + avatar.
class _TopBar extends ConsumerWidget {
  const _TopBar();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Row(
      children: [
        Container(
          width: 38,
          height: 38,
          decoration: BoxDecoration(
            gradient: ColiGoTheme.headerGradient,
            borderRadius: BorderRadius.circular(11),
          ),
          child: const Icon(LucideIcons.package, color: Colors.white, size: 20),
        ),
        const SizedBox(width: 10),
        RichText(
          text: const TextSpan(
            style: TextStyle(
              fontSize: 20,
              fontWeight: FontWeight.w900,
              letterSpacing: -0.4,
            ),
            children: [
              TextSpan(
                  text: 'Coli', style: TextStyle(color: ColiGoTheme.textStrong)),
              TextSpan(
                  text: 'Trip', style: TextStyle(color: ColiGoTheme.secondary)),
            ],
          ),
        ),
        const Spacer(),
        _BellButton(onTap: () => context.push('/notifications')),
        const SizedBox(width: 10),
        InkWell(
          onTap: () => ref.read(shellTabProvider.notifier).state = 4,
          customBorder: const CircleBorder(),
          child: Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                colors: [ColiGoTheme.tintBlue, Color(0xFFDCEBFF)],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              shape: BoxShape.circle,
              border: Border.all(color: ColiGoTheme.border),
            ),
            child: const Icon(LucideIcons.user,
                color: ColiGoTheme.primary, size: 20),
          ),
        ),
      ],
    );
  }
}

/// Cloche de notifications avec **badge du compteur non lus** réel
/// (`GET /notifications/me/unread-count`). Masqué si 0, « 99+ » au-delà de 99.
class _BellButton extends ConsumerWidget {
  const _BellButton({required this.onTap});
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final count = ref.watch(notificationsUnreadCountProvider).valueOrNull ?? 0;
    return Material(
      color: ColiGoTheme.surface,
      shape: const CircleBorder(side: BorderSide(color: ColiGoTheme.border)),
      child: InkWell(
        onTap: onTap,
        customBorder: const CircleBorder(),
        child: Padding(
          padding: const EdgeInsets.all(9),
          child: SizedBox(
            width: 20,
            height: 20,
            child: Stack(
              clipBehavior: Clip.none,
              children: [
                const Icon(LucideIcons.bell,
                    color: ColiGoTheme.textStrong, size: 20),
                if (count > 0)
                  Positioned(
                    right: -7,
                    top: -7,
                    child: _UnreadBadge(count: count),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Pastille du nombre de notifications non lues (« 99+ » si > 99).
class _UnreadBadge extends StatelessWidget {
  const _UnreadBadge({required this.count});
  final int count;

  @override
  Widget build(BuildContext context) {
    final label = count > 99 ? '99+' : '$count';
    return Container(
      constraints: const BoxConstraints(minWidth: 16),
      height: 16,
      padding: const EdgeInsets.symmetric(horizontal: 4),
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: ColiGoTheme.primary,
        borderRadius: BorderRadius.circular(ColiGoTheme.radiusPill),
        border: Border.all(color: Colors.white, width: 1.5),
      ),
      child: Text(
        label,
        style: const TextStyle(
          color: Colors.white,
          fontSize: 9.5,
          fontWeight: FontWeight.w800,
          height: 1.0,
        ),
      ),
    );
  }
}

/// Grand hero clair : salutation, titre, gage de confiance et visuel aérien
/// décoratif. **Aucun sélecteur de rôle** — ColiGo reste un compte unique.
class _HeroCard extends StatelessWidget {
  const _HeroCard({required this.firstName});
  final String firstName;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final name = firstName.trim();
    final hello = s.tr('Bonjour', 'Hello');
    final greeting = name.isEmpty ? '$hello 👋' : '$hello $name 👋';

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          colors: [Color(0xFFEAF3FF), Color(0xFFE7FBFF)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(ColiGoTheme.radiusLg),
        border: Border.all(color: ColiGoTheme.border),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  greeting,
                  style: const TextStyle(
                    color: ColiGoTheme.textMuted,
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  s.tr('Envoyez des colis,\npubliez des trajets.',
                      'Send parcels,\npublish trips.'),
                  style: const TextStyle(
                    color: ColiGoTheme.textStrong,
                    fontSize: 23,
                    height: 1.18,
                    fontWeight: FontWeight.w900,
                    letterSpacing: -0.4,
                  ),
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    const Icon(LucideIcons.shieldCheck,
                        size: 14, color: ColiGoTheme.textMuted),
                    const SizedBox(width: 6),
                    Flexible(
                      child: Text(
                        s.tr('Paiement sécurisé · Identités vérifiées',
                            'Secure payment · Verified identities'),
                        style: const TextStyle(
                          color: ColiGoTheme.textMuted,
                          fontSize: 11.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          const _HeroArt(),
        ],
      ),
    );
  }
}

/// Visuel décoratif aérien : avion, route pointillée bouclée, pin, colis 3D.
class _HeroArt extends StatelessWidget {
  const _HeroArt();

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: 116,
      height: 132,
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          Positioned.fill(child: CustomPaint(painter: _RoutePainter())),
          Positioned(
            right: 2,
            top: 2,
            child: Transform.rotate(
              angle: -0.28,
              child: const Icon(LucideIcons.plane,
                  color: ColiGoTheme.primary, size: 30),
            ),
          ),
          const Positioned(
            left: 8,
            top: 46,
            child: Icon(Icons.location_on,
                color: ColiGoTheme.primary, size: 26),
          ),
          const Positioned(
            right: 6,
            bottom: 0,
            child: _IsoBox(size: 58),
          ),
        ],
      ),
    );
  }
}

/// Route pointillée bouclée reliant l'avion au sol (style maquette).
class _RoutePainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = ColiGoTheme.primary.withValues(alpha: 0.45)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2
      ..strokeCap = StrokeCap.round;

    final path = Path()
      ..moveTo(size.width * 0.86, size.height * 0.12)
      ..cubicTo(
        size.width * 0.55, size.height * 0.18,
        size.width * 0.62, size.height * 0.52,
        size.width * 0.30, size.height * 0.46,
      )
      ..cubicTo(
        size.width * 0.05, size.height * 0.42,
        size.width * 0.10, size.height * 0.72,
        size.width * 0.34, size.height * 0.70,
      );

    _drawDashed(canvas, path, paint, dash: 5, gap: 5);
  }

  void _drawDashed(Canvas canvas, Path path, Paint paint,
      {required double dash, required double gap}) {
    for (final metric in path.computeMetrics()) {
      var distance = 0.0;
      while (distance < metric.length) {
        canvas.drawPath(
          metric.extractPath(distance, distance + dash),
          paint,
        );
        distance += dash + gap;
      }
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

/// Petit colis isométrique (trois faces bleues) dessiné à la main.
class _IsoBox extends StatelessWidget {
  const _IsoBox({required this.size});
  final double size;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: size,
      height: size,
      child: CustomPaint(painter: _IsoBoxPainter()),
    );
  }
}

class _IsoBoxPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final cx = w / 2;
    final topY = h * 0.10;
    final midY = h * 0.36;
    final botY = h * 0.90;
    final leftX = w * 0.08;
    final rightX = w * 0.92;

    final top = Path()
      ..moveTo(cx, topY)
      ..lineTo(rightX, midY)
      ..lineTo(cx, midY + (midY - topY))
      ..lineTo(leftX, midY)
      ..close();
    final left = Path()
      ..moveTo(leftX, midY)
      ..lineTo(cx, midY + (midY - topY))
      ..lineTo(cx, botY)
      ..lineTo(leftX, botY - (midY - topY))
      ..close();
    final right = Path()
      ..moveTo(rightX, midY)
      ..lineTo(cx, midY + (midY - topY))
      ..lineTo(cx, botY)
      ..lineTo(rightX, botY - (midY - topY))
      ..close();

    canvas.drawPath(top, Paint()..color = const Color(0xFF7FB6F5));
    canvas.drawPath(left, Paint()..color = const Color(0xFF3B82E0));
    canvas.drawPath(right, Paint()..color = const Color(0xFF2563C9));

    // Ruban clair sur la face avant.
    final tape = Paint()
      ..color = Colors.white.withValues(alpha: 0.35)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.4;
    canvas.drawLine(Offset(cx, midY + (midY - topY)), Offset(cx, botY), tape);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

/// Grande carte d'action à dégradé (illustration en verre, titre, sous-titre,
/// bouton flèche circulaire).
class _BigActionCard extends StatelessWidget {
  const _BigActionCard({
    required this.illustration,
    required this.title,
    required this.subtitle,
    required this.gradient,
    required this.onTap,
  });

  final Widget illustration;
  final String title;
  final String subtitle;
  final List<Color> gradient;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(ColiGoTheme.radiusLg),
        child: Container(
          height: 188,
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            gradient: LinearGradient(
              colors: gradient,
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
            ),
            borderRadius: BorderRadius.circular(ColiGoTheme.radiusLg),
            boxShadow: [
              BoxShadow(
                color: gradient.last.withValues(alpha: 0.34),
                blurRadius: 22,
                offset: const Offset(0, 12),
              ),
            ],
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(child: Center(child: illustration)),
              Text(
                title,
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 17,
                  height: 1.12,
                  fontWeight: FontWeight.w900,
                ),
              ),
              const SizedBox(height: 3),
              Row(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Expanded(
                    child: Text(
                      subtitle,
                      style: TextStyle(
                        color: Colors.white.withValues(alpha: 0.92),
                        fontSize: 11.5,
                        height: 1.2,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Container(
                    width: 36,
                    height: 36,
                    decoration: const BoxDecoration(
                      color: Colors.white,
                      shape: BoxShape.circle,
                    ),
                    child: Icon(LucideIcons.arrowRight,
                        color: gradient.last, size: 18),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Illustration « colis » en verre translucide pour la carte Envoyer.
class _BoxGlassArt extends StatelessWidget {
  const _BoxGlassArt();

  @override
  Widget build(BuildContext context) => const _GlassPanel(child: _IsoBox(size: 46));
}

/// Illustration « avion » en verre translucide pour la carte Publier.
class _PlaneGlassArt extends StatelessWidget {
  const _PlaneGlassArt();

  @override
  Widget build(BuildContext context) => const _GlassPanel(
        child: Icon(LucideIcons.plane, color: Colors.white, size: 40),
      );
}

/// Panneau verre dépoli (fond des illustrations sur cartes dégradé).
class _GlassPanel extends StatelessWidget {
  const _GlassPanel({required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 78,
      height: 72,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.20),
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: Colors.white.withValues(alpha: 0.28)),
      ),
      child: child,
    );
  }
}

/// Titre de section d'accueil — sobre et premium : bleu nuit ColiGo, poids 700,
/// aligné à gauche avec les cartes. Pas de tout-majuscule, aucune action à droite.
class _HomeSectionTitle extends StatelessWidget {
  const _HomeSectionTitle(this.text);
  final String text;

  @override
  Widget build(BuildContext context) {
    return Text(
      text,
      style: const TextStyle(
        fontSize: 16.5,
        fontWeight: FontWeight.w700,
        color: ColiGoTheme.textStrong,
        letterSpacing: -0.1,
      ),
    );
  }
}

/// Carte marketplace compacte (2 colonnes) : icône ronde tintée, titre,
/// sous-titre, chevron.
class _MarketCard extends StatelessWidget {
  const _MarketCard({
    required this.icon,
    required this.iconColor,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  final IconData icon;
  final Color iconColor;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: ColiGoTheme.surface,
      borderRadius: BorderRadius.circular(ColiGoTheme.radiusCard),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(ColiGoTheme.radiusCard),
        child: Container(
          padding: const EdgeInsets.all(15),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(ColiGoTheme.radiusCard),
            border: Border.all(color: ColiGoTheme.border),
            boxShadow: ColiGoTheme.cardShadow,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    width: 44,
                    height: 44,
                    decoration: BoxDecoration(
                      color: iconColor.withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(13),
                    ),
                    child: Icon(icon, color: iconColor, size: 22),
                  ),
                  const Spacer(),
                  const Icon(LucideIcons.chevronRight,
                      color: ColiGoTheme.textMuted, size: 18),
                ],
              ),
              const SizedBox(height: 12),
              Text(
                title.replaceAll('\n', ' '),
                style: const TextStyle(
                  fontWeight: FontWeight.w800,
                  fontSize: 14.5,
                  height: 1.15,
                  color: ColiGoTheme.textStrong,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                subtitle,
                style: const TextStyle(
                  fontSize: 12,
                  color: ColiGoTheme.textMuted,
                  height: 1.3,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Petite tuile d'accès rapide (icône tintée + label).
class _QuickTile extends StatelessWidget {
  const _QuickTile({
    required this.icon,
    required this.label,
    required this.onTap,
    this.color = ColiGoTheme.primary,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: ColiGoTheme.surface,
      borderRadius: BorderRadius.circular(ColiGoTheme.radiusSm),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(ColiGoTheme.radiusSm),
        child: Container(
          height: 116,
          padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 10),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(ColiGoTheme.radiusSm),
            border: Border.all(color: ColiGoTheme.border),
            boxShadow: ColiGoTheme.cardShadow,
          ),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: color.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(13),
                ),
                child: Icon(icon, color: color, size: 20),
              ),
              const SizedBox(height: 8),
              Flexible(
                child: Text(
                  label,
                  maxLines: 2,
                  textAlign: TextAlign.center,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontWeight: FontWeight.w700,
                    fontSize: 10.5,
                    height: 1.12,
                    color: ColiGoTheme.textStrong,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _KycCard extends StatelessWidget {
  const _KycCard({required this.verified});
  final bool verified;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final color = verified ? ColiGoTheme.success : ColiGoTheme.primary;
    return ColigoSectionCard(
      child: Row(
        children: [
          _ShieldBadge(color: color, verified: verified),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  verified
                      ? s.identityVerified
                      : s.tr('Vérifiez votre identité', 'Verify your identity'),
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 14.5,
                    color: ColiGoTheme.textStrong,
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  verified
                      ? s.tr('Vous pouvez transporter des colis.',
                          'You can carry parcels.')
                      : s.tr(
                          'Renforcez la confiance et débloquez toutes les fonctionnalités.',
                          'Build trust and unlock all features.'),
                  style: const TextStyle(
                      color: ColiGoTheme.textMuted, fontSize: 12, height: 1.3),
                ),
              ],
            ),
          ),
          if (!verified) ...[
            const SizedBox(width: 10),
            _VerifyButton(onTap: () => context.push('/kyc')),
          ] else
            const Icon(LucideIcons.chevronRight,
                color: ColiGoTheme.textMuted, size: 20),
        ],
      ),
    );
  }
}

/// Bouclier premium avec halo circulaire (état KYC).
class _ShieldBadge extends StatelessWidget {
  const _ShieldBadge({required this.color, required this.verified});
  final Color color;
  final bool verified;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: 52,
      height: 52,
      child: Stack(
        alignment: Alignment.center,
        children: [
          Container(
            width: 52,
            height: 52,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              border: Border.all(
                color: color.withValues(alpha: 0.22),
                width: 2,
              ),
            ),
          ),
          Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(
              gradient: LinearGradient(
                colors: [color, color.withValues(alpha: 0.7)],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              borderRadius: BorderRadius.circular(13),
              boxShadow: [
                BoxShadow(
                  color: color.withValues(alpha: 0.30),
                  blurRadius: 12,
                  offset: const Offset(0, 6),
                ),
              ],
            ),
            child: Icon(
              verified ? LucideIcons.shieldCheck : LucideIcons.shieldCheck,
              color: Colors.white,
              size: 21,
            ),
          ),
        ],
      ),
    );
  }
}

class _VerifyButton extends StatelessWidget {
  const _VerifyButton({required this.onTap});
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return Material(
      color: ColiGoTheme.surface,
      borderRadius: BorderRadius.circular(ColiGoTheme.radiusPill),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(ColiGoTheme.radiusPill),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(ColiGoTheme.radiusPill),
            border: Border.all(color: ColiGoTheme.primary.withValues(alpha: 0.5)),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                s.tr('Vérifier', 'Verify'),
                style: const TextStyle(
                  color: ColiGoTheme.primary,
                  fontWeight: FontWeight.w800,
                  fontSize: 13,
                ),
              ),
              const SizedBox(width: 4),
              const Icon(LucideIcons.chevronRight,
                  color: ColiGoTheme.primary, size: 16),
            ],
          ),
        ),
      ),
    );
  }
}
