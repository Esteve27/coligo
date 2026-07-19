import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../shared/i18n/app_strings.dart';
import '../../shared/widgets/placeholder_screen.dart';

/// Mes réservations (workflow booking → paiement → suivi). Réf. web : `/bookings`.
class BookingsScreen extends StatelessWidget {
  const BookingsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return PlaceholderScreen(
      title: s.bookings,
      subtitle: s.tr(
        'Suivi de vos réservations et paiements. (Réf. web /bookings)',
        'Track your bookings and payments. (Web ref /bookings)',
      ),
      icon: LucideIcons.calendar,
    );
  }
}
