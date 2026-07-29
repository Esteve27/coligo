import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../shared/design_system/colitrip_design_system.dart';
import '../../shared/i18n/app_strings.dart';

/// Cadre légal & confidentialité (PHASE 91-G) — refonte visuelle uniquement.
/// **Contenu juridique inchangé** (indicatif MVP, non contractuel). Réf. web `/legal`.
class LegalScreen extends StatelessWidget {
  const LegalScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);

    final sections = <(IconData, String, String)>[
      (
        LucideIcons.fileText,
        s.tr('Conditions d’utilisation', 'Terms of use'),
        s.tr(
          'ColiTrip met en relation des expéditeurs et des voyageurs pour le transport collaboratif de colis. En utilisant l’application, vous acceptez d’agir de bonne foi, de fournir des informations exactes et de respecter les lois applicables au transport et à l’import/export.',
          'ColiTrip connects senders and travelers for collaborative parcel transport. By using the app you agree to act in good faith, provide accurate information, and comply with laws applicable to transport and import/export.',
        ),
      ),
      (
        LucideIcons.ban,
        s.tr('Objets interdits', 'Prohibited items'),
        s.tr(
          'Sont strictement interdits : argent liquide, armes, drogues, produits illégaux, contrefaçons, matières dangereuses, denrées périssables non autorisées et tout objet réglementé. L’expéditeur confirme la conformité de chaque colis avant publication.',
          'Strictly prohibited: cash, weapons, drugs, illegal goods, counterfeits, hazardous materials, unauthorized perishables and any regulated item. The sender confirms each parcel’s compliance before publishing.',
        ),
      ),
      (
        LucideIcons.users,
        s.tr('Responsabilités expéditeur / voyageur',
            'Sender / traveler responsibilities'),
        s.tr(
          'L’expéditeur est responsable du contenu déclaré de son colis. Le voyageur transporte de bonne foi et peut refuser un colis. Les deux parties confirment la remise et la livraison via les codes prévus dans l’application.',
          'The sender is responsible for the declared contents of their parcel. The traveler carries in good faith and may refuse a parcel. Both parties confirm handover and delivery via the codes provided in the app.',
        ),
      ),
      (
        LucideIcons.creditCard,
        s.tr('Paiement et litiges', 'Payment and disputes'),
        s.tr(
          'Les paiements sont traités par un prestataire sécurisé. Les fonds sont conservés jusqu’à confirmation de livraison, puis versés au voyageur. En cas de problème, un litige peut être ouvert ; ColiTrip examine les éléments avant toute décision de remboursement.',
          'Payments are processed by a secure provider. Funds are held until delivery is confirmed, then paid to the traveler. In case of a problem, a dispute can be opened; ColiTrip reviews the evidence before any refund decision.',
        ),
      ),
      (
        LucideIcons.lock,
        s.tr('Confidentialité', 'Privacy'),
        s.tr(
          'Vos données personnelles servent uniquement au fonctionnement du service (mise en relation, sécurité, support). Les coordonnées d’un correspondant ne sont jamais exposées au-delà du nécessaire. Vous pouvez demander la suppression de votre compte.',
          'Your personal data is used only to operate the service (matching, safety, support). A counterpart’s contact details are never exposed beyond what is necessary. You may request deletion of your account.',
        ),
      ),
      (
        LucideIcons.shieldCheck,
        s.tr('KYC et sécurité', 'KYC and safety'),
        s.tr(
          'La vérification d’identité (KYC) est requise pour publier des trajets et transporter des colis. Les documents transmis sont traités de façon confidentielle et conservés uniquement le temps nécessaire à la vérification et aux obligations légales.',
          'Identity verification (KYC) is required to publish trips and carry parcels. Submitted documents are handled confidentially and kept only as long as necessary for verification and legal obligations.',
        ),
      ),
    ];

    return Scaffold(
      backgroundColor: ColiTripColors.appBackground,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            ColiTripScreenHeader(
              title: s.legal,
              subtitle: s.tr('Contenu indicatif ColiTrip.', 'ColiTrip indicative content.'),
              onBack: () => context.pop(),
            ),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(
                  ColiTripSpacing.screenHMargin,
                  ColiTripSpacing.s16,
                  ColiTripSpacing.screenHMargin,
                  ColiTripSpacing.s32,
                ),
                children: [
                  ColiTripBanner.warning(s.legalMvpDisclaimer),
                  const SizedBox(height: ColiTripSpacing.s24),
                  for (var i = 0; i < sections.length; i++) ...[
                    if (i > 0) const SizedBox(height: ColiTripSpacing.s24),
                    _LegalSection(
                      icon: sections[i].$1,
                      title: sections[i].$2,
                      body: sections[i].$3,
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _LegalSection extends StatelessWidget {
  const _LegalSection(
      {required this.icon, required this.title, required this.body});

  final IconData icon;
  final String title;
  final String body;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Icon(icon,
                size: ColiTripIconSizes.inline, color: ColiTripColors.brandPrimary),
            const SizedBox(width: ColiTripSpacing.s8),
            Expanded(
                child: Text(title, style: ColiTripTypography.sectionTitle)),
          ],
        ),
        const SizedBox(height: ColiTripSpacing.s8),
        Text(body, style: ColiTripTypography.bodyMedium),
      ],
    );
  }
}
