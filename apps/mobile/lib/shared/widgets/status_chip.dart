import 'package:flutter/material.dart';

import '../ui/coligo_badge.dart';

/// Pastille de statut — délègue au badge premium du design system
/// ([ColigoStatusBadge]). Conservé pour compatibilité avec les cartes existantes.
class StatusChip extends StatelessWidget {
  const StatusChip({super.key, required this.status, required this.label});

  /// Statut brut backend (pour choisir la tonalité).
  final String? status;

  /// Libellé déjà traduit à afficher.
  final String label;

  @override
  Widget build(BuildContext context) =>
      ColigoStatusBadge.fromStatus(status, label);
}
