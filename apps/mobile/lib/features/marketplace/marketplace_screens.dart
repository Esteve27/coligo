import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../shared/i18n/app_strings.dart';
import '../../shared/widgets/placeholder_screen.dart';

/// Trouver des voyageurs (trajets disponibles). Réf. web : `/travelers`.
class TravelersScreen extends StatelessWidget {
  const TravelersScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return PlaceholderScreen(
      title: s.findTravelers,
      subtitle: s.tr(
        'Trajets disponibles pour transporter votre colis. (Réf. web /travelers)',
        'Available trips to carry your parcel. (Web ref /travelers)',
      ),
      icon: LucideIcons.navigation,
    );
  }
}

/// Trouver des expéditeurs (colis disponibles). Réf. web : `/senders`.
class SendersScreen extends StatelessWidget {
  const SendersScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return PlaceholderScreen(
      title: s.findSenders,
      subtitle: s.tr(
        'Colis compatibles avec vos trajets. (Réf. web /senders)',
        'Parcels matching your trips. (Web ref /senders)',
      ),
      icon: LucideIcons.package,
    );
  }
}
