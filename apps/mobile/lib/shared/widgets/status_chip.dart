import 'package:flutter/material.dart';

import '../../app/theme.dart';

/// Petite pastille de statut colorée selon l'état (publié = vert, annulé/litige
/// = rouge, sinon neutre).
class StatusChip extends StatelessWidget {
  const StatusChip({super.key, required this.status, required this.label});

  /// Statut brut backend (pour choisir la couleur).
  final String? status;

  /// Libellé déjà traduit à afficher.
  final String label;

  Color get _color {
    switch (status) {
      case 'published':
      case 'delivered':
      case 'completed':
        return ColiGoTheme.success;
      case 'cancelled':
      case 'disputed':
        return ColiGoTheme.danger;
      default:
        return ColiGoTheme.primary;
    }
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: _color.withValues(alpha: 0.10),
        borderRadius: BorderRadius.circular(ColiGoTheme.radiusPill),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: _color,
          fontSize: 12,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}
