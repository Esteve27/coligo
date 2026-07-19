import 'package:flutter/material.dart';

import '../../app/theme.dart';

/// Tonalité sémantique d'un badge de statut.
enum ColigoBadgeTone { neutral, info, success, warning, danger }

/// Badge de statut premium (pastille colorée douce + point + libellé).
class ColigoStatusBadge extends StatelessWidget {
  const ColigoStatusBadge({
    super.key,
    required this.label,
    this.tone = ColigoBadgeTone.info,
    this.icon,
  });

  final String label;
  final ColigoBadgeTone tone;
  final IconData? icon;

  /// Déduit la tonalité d'un statut backend (colis / trajet / réservation /
  /// paiement / ticket).
  factory ColigoStatusBadge.fromStatus(String? status, String label) {
    return ColigoStatusBadge(label: label, tone: _toneFor(status));
  }

  static ColigoBadgeTone _toneFor(String? status) {
    switch (status) {
      case 'published':
      case 'delivered':
      case 'completed':
      case 'paid':
      case 'released':
      case 'approved':
      case 'resolved':
      case 'closed':
        return ColigoBadgeTone.success;
      case 'cancelled':
      case 'disputed':
      case 'rejected':
      case 'failed':
        return ColigoBadgeTone.danger;
      case 'pending':
      case 'under_review':
      case 'requires_action':
      case 'unpaid':
        return ColigoBadgeTone.warning;
      default:
        return ColigoBadgeTone.info;
    }
  }

  Color get _color {
    switch (tone) {
      case ColigoBadgeTone.success:
        return ColiGoTheme.success;
      case ColigoBadgeTone.danger:
        return ColiGoTheme.danger;
      case ColigoBadgeTone.warning:
        return const Color(0xFFB4791A);
      case ColigoBadgeTone.neutral:
        return ColiGoTheme.textMuted;
      case ColigoBadgeTone.info:
        return ColiGoTheme.primary;
    }
  }

  @override
  Widget build(BuildContext context) {
    final color = _color;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.11),
        borderRadius: BorderRadius.circular(ColiGoTheme.radiusPill),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 12, color: color),
            const SizedBox(width: 5),
          ] else ...[
            Container(
              width: 6,
              height: 6,
              decoration: BoxDecoration(color: color, shape: BoxShape.circle),
            ),
            const SizedBox(width: 6),
          ],
          Text(
            label,
            style: TextStyle(
              color: color,
              fontSize: 11.5,
              fontWeight: FontWeight.w800,
            ),
          ),
        ],
      ),
    );
  }
}
