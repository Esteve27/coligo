import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/theme.dart';
import '../../shared/i18n/app_strings.dart';

/// Cadre légal & confidentialité — **contenu statique indicatif (MVP)**, aligné
/// sur l'esprit du web. Non contractuel : à valider juridiquement avant
/// lancement. Réf. web `/legal`.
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
          'ColiGo met en relation des expéditeurs et des voyageurs pour le transport collaboratif de colis. En utilisant l’application, vous acceptez d’agir de bonne foi, de fournir des informations exactes et de respecter les lois applicables au transport et à l’import/export.',
          'ColiGo connects senders and travelers for collaborative parcel transport. By using the app you agree to act in good faith, provide accurate information, and comply with laws applicable to transport and import/export.',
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
          'Les paiements sont traités par un prestataire sécurisé. Les fonds sont conservés jusqu’à confirmation de livraison, puis versés au voyageur. En cas de problème, un litige peut être ouvert ; ColiGo examine les éléments avant toute décision de remboursement.',
          'Payments are processed by a secure provider. Funds are held until delivery is confirmed, then paid to the traveler. In case of a problem, a dispute can be opened; ColiGo reviews the evidence before any refund decision.',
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
      appBar: AppBar(title: Text(s.legal)),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: const Color(0xFFFFF6E5),
              borderRadius: BorderRadius.circular(ColiGoTheme.radiusCard),
              border: Border.all(color: const Color(0xFFF3D28A)),
            ),
            child: Row(
              children: [
                const Icon(LucideIcons.triangleAlert,
                    size: 18, color: Color(0xFFB4791A)),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    s.legalMvpDisclaimer,
                    style: const TextStyle(
                        color: Color(0xFF7A5410), fontSize: 12.5, height: 1.4),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          ...sections.map((sec) => _LegalSection(
                icon: sec.$1,
                title: sec.$2,
                body: sec.$3,
              )),
        ],
      ),
    );
  }
}

class _LegalSection extends StatelessWidget {
  const _LegalSection({
    required this.icon,
    required this.title,
    required this.body,
  });

  final IconData icon;
  final String title;
  final String body;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: ColiGoTheme.surface,
        borderRadius: BorderRadius.circular(ColiGoTheme.radiusCard),
        border: Border.all(color: ColiGoTheme.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(icon, size: 18, color: ColiGoTheme.primary),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  title,
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 15,
                    color: ColiGoTheme.textStrong,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            body,
            style: const TextStyle(
              color: ColiGoTheme.textMuted,
              fontSize: 13.5,
              height: 1.55,
            ),
          ),
        ],
      ),
    );
  }
}
