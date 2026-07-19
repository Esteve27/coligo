import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../shared/i18n/app_strings.dart';
import '../../shared/widgets/placeholder_screen.dart';

/// Vérification d'identité (KYC) — **uniquement** la vérification, jamais
/// l'édition du profil (séparés comme sur le web, PHASE 64-D). Réf. web : `/kyc`.
class KycScreen extends StatelessWidget {
  const KycScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return PlaceholderScreen(
      title: s.verifyIdentity,
      subtitle: s.tr(
        'Vérifiez votre identité pour transporter des colis. (Réf. web /kyc)',
        'Verify your identity to carry parcels. (Web ref /kyc)',
      ),
      icon: LucideIcons.shieldCheck,
    );
  }
}
