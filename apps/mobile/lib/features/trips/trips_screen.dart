import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../shared/i18n/app_strings.dart';
import '../../shared/widgets/placeholder_screen.dart';

/// Mes trajets — accessible à **tout** compte (KYC requis pour publier, pas un
/// type de compte). Réf. web : `/trips`.
class TripsScreen extends StatelessWidget {
  const TripsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return PlaceholderScreen(
      title: s.navTrips,
      subtitle: s.tr(
        'Vos trajets publiés apparaîtront ici. (Réf. web /trips)',
        'Your published trips will appear here. (Web ref /trips)',
      ),
      icon: LucideIcons.navigation,
    );
  }
}
