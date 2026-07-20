import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/theme.dart';
import '../i18n/app_strings.dart';

/// Ligne d'itinéraire « départ → arrivée » premium en **deux lignes** : départ
/// en haut, arrivée en bas, reliés par un rail pointillé vertical avec une chip
/// avion centrale. Les villes disposent de toute la largeur (peu de troncature).
/// Réutilisée par les cartes colis / trajets / réservations → rendu homogène.
class ColigoRouteLine extends StatelessWidget {
  const ColigoRouteLine({super.key, required this.from, required this.to});

  final String from;
  final String to;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 2, vertical: 2),
      child: IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const _Rail(),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  _endpoint(s.tr('Départ', 'From'), from),
                  const SizedBox(height: 14),
                  _endpoint(s.tr('Arrivée', 'To'), to),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _endpoint(String caption, String place) => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            caption.toUpperCase(),
            style: const TextStyle(
              color: ColiGoTheme.textMuted,
              fontSize: 10,
              fontWeight: FontWeight.w800,
              letterSpacing: 0.6,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            place,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              color: ColiGoTheme.textStrong,
              fontSize: 14.5,
              fontWeight: FontWeight.w800,
            ),
          ),
        ],
      );
}

/// Rail vertical : puce départ (bleu) en haut, ligne pointillée + chip avion au
/// centre, puce arrivée (cyan) en bas.
class _Rail extends StatelessWidget {
  const _Rail();

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: 24,
      child: Column(
        children: [
          const SizedBox(height: 4),
          _dot(ColiGoTheme.primary),
          Expanded(
            child: Stack(
              alignment: Alignment.center,
              children: [
                const Positioned.fill(
                  child: Center(
                    child: SizedBox(
                      width: 2,
                      child: CustomPaint(painter: _VDashPainter()),
                    ),
                  ),
                ),
                Container(
                  width: 24,
                  height: 24,
                  decoration: BoxDecoration(
                    color: Colors.white,
                    shape: BoxShape.circle,
                    border: Border.all(color: ColiGoTheme.border),
                    boxShadow: ColiGoTheme.cardShadow,
                  ),
                  child: Transform.rotate(
                    angle: 0.78, // avion pointant vers le bas (arrivée)
                    child: const Icon(LucideIcons.plane,
                        size: 12, color: ColiGoTheme.primary),
                  ),
                ),
              ],
            ),
          ),
          _dot(ColiGoTheme.secondary),
          const SizedBox(height: 4),
        ],
      ),
    );
  }

  Widget _dot(Color color) => Container(
        width: 10,
        height: 10,
        decoration: BoxDecoration(
          color: color,
          shape: BoxShape.circle,
          border: Border.all(color: color.withValues(alpha: 0.22), width: 3),
        ),
      );
}

class _VDashPainter extends CustomPainter {
  const _VDashPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = ColiGoTheme.primary.withValues(alpha: 0.30)
      ..strokeWidth = 2
      ..strokeCap = StrokeCap.round;
    final x = size.width / 2;
    const dash = 3.0;
    const gap = 4.0;
    var y = 0.0;
    while (y < size.height) {
      canvas.drawLine(Offset(x, y), Offset(x, y + dash), paint);
      y += dash + gap;
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
