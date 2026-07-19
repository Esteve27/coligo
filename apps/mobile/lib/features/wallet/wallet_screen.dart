import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../shared/i18n/app_strings.dart';
import '../../shared/widgets/placeholder_screen.dart';

/// Portefeuille — accessible à **tout** compte (solde à zéro si aucun gain).
/// Réf. web : `/wallet`.
class WalletScreen extends StatelessWidget {
  const WalletScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return PlaceholderScreen(
      title: s.wallet,
      subtitle: s.tr(
        'Gains et versements de vos livraisons. (Réf. web /wallet)',
        'Earnings and payouts from your deliveries. (Web ref /wallet)',
      ),
      icon: LucideIcons.wallet,
    );
  }
}
