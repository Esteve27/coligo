import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../shared/i18n/app_strings.dart';
import '../../shared/widgets/placeholder_screen.dart';

/// Modifier mes informations — **séparé du KYC** (PHASE 64-D).
/// Champs éditables : prénom, nom, téléphone, pays, ville. Email en lecture seule.
/// Réf. web : `/account/edit`.
class EditAccountScreen extends StatelessWidget {
  const EditAccountScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return PlaceholderScreen(
      title: s.editInfo,
      subtitle: s.tr(
        'Mettez à jour prénom, nom, téléphone, pays, ville. Email en lecture seule. (Réf. web /account/edit)',
        'Update first name, last name, phone, country, city. Email read-only. (Web ref /account/edit)',
      ),
      icon: LucideIcons.edit,
    );
  }
}
