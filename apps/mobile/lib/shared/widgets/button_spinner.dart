import 'package:flutter/material.dart';

/// Contenu de bouton pour un état « en cours » : petit spinner blanc + libellé.
/// Réutilisé par les écrans auth et l'édition de profil.
class ButtonSpinner extends StatelessWidget {
  const ButtonSpinner({super.key, required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        const SizedBox(
          width: 16,
          height: 16,
          child: CircularProgressIndicator(
            strokeWidth: 2,
            valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
          ),
        ),
        const SizedBox(width: 10),
        Text(label),
      ],
    );
  }
}
