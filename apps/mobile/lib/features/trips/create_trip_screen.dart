import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../shared/i18n/app_strings.dart';
import '../../shared/widgets/placeholder_screen.dart';

/// Publier un trajet — accessible à tout compte (KYC requis pour finaliser, pas
/// un type de compte). Réf. web : `/trips/new`.
class CreateTripScreen extends StatelessWidget {
  const CreateTripScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return PlaceholderScreen(
      title: s.publishTrip,
      subtitle: s.tr(
        'Ajoutez votre trajet et l’espace disponible. (Réf. web /trips/new)',
        'Add your trip and available space. (Web ref /trips/new)',
      ),
      icon: LucideIcons.navigation,
    );
  }
}
