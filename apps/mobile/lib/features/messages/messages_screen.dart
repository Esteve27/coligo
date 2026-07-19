import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../shared/i18n/app_strings.dart';
import '../../shared/widgets/placeholder_screen.dart';

/// Messages. Réf. web : `/messages`.
class MessagesScreen extends StatelessWidget {
  const MessagesScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return PlaceholderScreen(
      title: s.navMessages,
      subtitle: s.tr(
        'Vos conversations liées aux réservations. (Réf. web /messages)',
        'Your booking conversations. (Web ref /messages)',
      ),
      icon: LucideIcons.messageSquare,
    );
  }
}
