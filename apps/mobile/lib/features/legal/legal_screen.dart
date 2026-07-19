import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../shared/i18n/app_strings.dart';
import '../../shared/widgets/placeholder_screen.dart';

/// Cadre légal et confidentialité. Réf. web : `/legal`.
class LegalScreen extends StatelessWidget {
  const LegalScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return PlaceholderScreen(
      title: s.legal,
      subtitle: s.tr(
        "Conditions d'utilisation, confidentialité, sécurité. (Réf. web /legal)",
        'Terms, privacy and safety rules. (Web ref /legal)',
      ),
      icon: LucideIcons.scale,
    );
  }
}
