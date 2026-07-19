import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../shared/i18n/app_strings.dart';
import '../../shared/widgets/placeholder_screen.dart';

/// Inscription — **compte unique** : jamais de choix « expéditeur / voyageur ».
/// Réf. web : `/register` (le web n'envoie plus de `role`).
class RegisterScreen extends StatelessWidget {
  const RegisterScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return PlaceholderScreen(
      title: s.tr('Créer un compte ColiGo', 'Create a ColiGo account'),
      subtitle: s.tr(
        'Un seul compte : envoyez des colis et publiez des trajets. Pas besoin de créer deux comptes.',
        'One account: send parcels and publish trips. No need to create two accounts.',
      ),
      icon: LucideIcons.userPlus,
    );
  }
}
