import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../shared/i18n/app_strings.dart';
import '../../shared/widgets/placeholder_screen.dart';

/// Mes colis — accessible à **tout** compte (compte unique).
/// Réf. web : `/parcels`.
class ParcelsScreen extends StatelessWidget {
  const ParcelsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return PlaceholderScreen(
      title: s.navParcels,
      subtitle: s.tr(
        'Vos colis publiés apparaîtront ici. (Réf. web /parcels)',
        'Your published parcels will appear here. (Web ref /parcels)',
      ),
      icon: LucideIcons.package,
    );
  }
}
