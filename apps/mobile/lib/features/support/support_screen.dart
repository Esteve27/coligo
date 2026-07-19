import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../shared/i18n/app_strings.dart';
import '../../shared/widgets/placeholder_screen.dart';

/// Support. Réf. web : `/support`.
class SupportScreen extends StatelessWidget {
  const SupportScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return PlaceholderScreen(
      title: s.support,
      subtitle: s.tr(
        'Aide et tickets de support ColiGo. (Réf. web /support)',
        'Help and ColiGo support tickets. (Web ref /support)',
      ),
      icon: LucideIcons.lifeBuoy,
    );
  }
}
