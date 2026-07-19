import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../shared/i18n/app_strings.dart';
import '../../shared/widgets/placeholder_screen.dart';

/// Envoyer un colis — accessible à tout compte. Réf. web : `/parcels/new`.
class CreateParcelScreen extends StatelessWidget {
  const CreateParcelScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return PlaceholderScreen(
      title: s.sendParcel,
      subtitle: s.tr(
        'Créez une demande d’envoi. (Réf. web /parcels/new)',
        'Create a shipping request. (Web ref /parcels/new)',
      ),
      icon: LucideIcons.package,
    );
  }
}
