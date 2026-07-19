import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/theme.dart';

/// Ligne d'itinéraire « départ → arrivée » avec puces colorées et flèche
/// centrale. Réutilisée par les cartes colis / trajets / réservations.
class ColigoRouteLine extends StatelessWidget {
  const ColigoRouteLine({super.key, required this.from, required this.to});

  final String from;
  final String to;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
            child: _end(from, ColiGoTheme.primary, CrossAxisAlignment.start)),
        const Padding(
          padding: EdgeInsets.symmetric(horizontal: 8),
          child:
              Icon(LucideIcons.arrowRight, size: 16, color: ColiGoTheme.textMuted),
        ),
        Expanded(
            child: _end(to, ColiGoTheme.secondary, CrossAxisAlignment.end)),
      ],
    );
  }

  Widget _end(String label, Color dot, CrossAxisAlignment align) {
    final isEnd = align == CrossAxisAlignment.end;
    return Row(
      mainAxisAlignment:
          isEnd ? MainAxisAlignment.end : MainAxisAlignment.start,
      children: [
        if (!isEnd) ...[_dot(dot), const SizedBox(width: 6)],
        Flexible(
          child: Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            textAlign: isEnd ? TextAlign.end : TextAlign.start,
            style: const TextStyle(
              color: ColiGoTheme.textStrong,
              fontSize: 13,
              fontWeight: FontWeight.w700,
            ),
          ),
        ),
        if (isEnd) ...[const SizedBox(width: 6), _dot(dot)],
      ],
    );
  }

  Widget _dot(Color color) => Container(
        width: 7,
        height: 7,
        decoration: BoxDecoration(color: color, shape: BoxShape.circle),
      );
}
