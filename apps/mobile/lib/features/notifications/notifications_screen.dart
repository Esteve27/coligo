import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../shared/i18n/app_strings.dart';
import '../../shared/widgets/placeholder_screen.dart';

/// Notifications. Réf. web : `/notifications`.
class NotificationsScreen extends StatelessWidget {
  const NotificationsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return PlaceholderScreen(
      title: s.notifications,
      subtitle: s.tr(
        'Vos notifications ColiGo. (Réf. web /notifications)',
        'Your ColiGo notifications. (Web ref /notifications)',
      ),
      icon: LucideIcons.bell,
    );
  }
}
