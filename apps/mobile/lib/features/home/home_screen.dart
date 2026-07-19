import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/ui/coligo_ui.dart';

/// Accueil — **compte unique**. Deux faces d'un même échange, jamais deux
/// comptes. Hero dégradé bleu → cyan aligné sur le web ColiGo.
class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final user = ref.watch(sessionProvider).user;
    final firstName = (user?.firstName.isNotEmpty ?? false) ? user!.firstName : null;

    return Scaffold(
      body: ListView(
        padding: EdgeInsets.zero,
        children: [
          _Hero(firstName: firstName),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 20, 16, 24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                ColigoSectionTitle(s.tr('La marketplace', 'The marketplace')),
                ColigoActionCard(
                  icon: LucideIcons.navigation,
                  title: s.findTravelers,
                  subtitle: s.tr(
                    'Consultez les trajets disponibles pour votre colis.',
                    'Browse available trips for your parcel.',
                  ),
                  onTap: () => context.push('/travelers'),
                ),
                const SizedBox(height: 12),
                ColigoActionCard(
                  icon: LucideIcons.package,
                  title: s.findSenders,
                  iconColor: ColiGoTheme.secondary,
                  subtitle: s.tr(
                    'Trouvez des colis compatibles avec vos trajets.',
                    'Find parcels matching your trips.',
                  ),
                  onTap: () => context.push('/senders'),
                ),
                const SizedBox(height: 24),
                ColigoSectionTitle(s.tr('Publier', 'Publish')),
                ColigoPrimaryButton(
                  label: s.sendParcel,
                  icon: LucideIcons.packagePlus,
                  onPressed: () => context.push('/parcels/new'),
                ),
                const SizedBox(height: 12),
                ColigoSecondaryButton(
                  label: s.publishTrip,
                  icon: LucideIcons.plane,
                  onPressed: () => context.push('/trips/new'),
                ),
                const SizedBox(height: 24),
                _TrustCard(verified: user?.isKycVerified ?? false),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _Hero extends StatelessWidget {
  const _Hero({this.firstName});
  final String? firstName;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return Container(
      width: double.infinity,
      padding: EdgeInsets.fromLTRB(
        22,
        MediaQuery.of(context).padding.top + 24,
        22,
        28,
      ),
      decoration: const BoxDecoration(
        gradient: ColiGoTheme.headerGradient,
        borderRadius: BorderRadius.vertical(bottom: Radius.circular(30)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _pill(s.tr('Voyageur · Expéditeur', 'Traveler · Sender')),
          const SizedBox(height: 16),
          Text(
            firstName != null
                ? s.tr('Bonjour $firstName 👋', 'Hi $firstName 👋')
                : 'ColiGo',
            style: const TextStyle(
              color: Colors.white,
              fontSize: 15,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            s.tr(
              'Envoyez des colis,\npubliez des trajets.',
              'Send parcels,\npublish trips.',
            ),
            style: const TextStyle(
              color: Colors.white,
              fontSize: 27,
              height: 1.15,
              fontWeight: FontWeight.w900,
              letterSpacing: -0.4,
            ),
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              const Icon(LucideIcons.shieldCheck, color: Colors.white, size: 16),
              const SizedBox(width: 7),
              Expanded(
                child: Text(
                  s.tr(
                    'Paiement sécurisé · Identités vérifiées',
                    'Secure payment · Verified identities',
                  ),
                  style: TextStyle(
                    color: Colors.white.withValues(alpha: 0.92),
                    fontSize: 12.5,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _pill(String text) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
        decoration: BoxDecoration(
          color: Colors.white.withValues(alpha: 0.18),
          borderRadius: BorderRadius.circular(999),
        ),
        child: Text(
          text,
          style: const TextStyle(
            color: Colors.white,
            fontWeight: FontWeight.w800,
            fontSize: 11.5,
            letterSpacing: 0.2,
          ),
        ),
      );
}

class _TrustCard extends StatelessWidget {
  const _TrustCard({required this.verified});
  final bool verified;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return ColigoSectionCard(
      onTap: () => context.push('/kyc'),
      child: Row(
        children: [
          Container(
            width: 46,
            height: 46,
            decoration: BoxDecoration(
              color: (verified ? ColiGoTheme.success : ColiGoTheme.primary)
                  .withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(14),
            ),
            child: Icon(
              verified ? LucideIcons.shieldCheck : LucideIcons.shieldAlert,
              color: verified ? ColiGoTheme.success : ColiGoTheme.primary,
            ),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  verified
                      ? s.tr('Identité vérifiée', 'Identity verified')
                      : s.tr('Vérifiez votre identité', 'Verify your identity'),
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 14.5,
                    color: ColiGoTheme.textStrong,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  verified
                      ? s.tr('Vous pouvez transporter des colis.',
                          'You can carry parcels.')
                      : s.tr('Requise pour publier des trajets.',
                          'Required to publish trips.'),
                  style: const TextStyle(
                      color: ColiGoTheme.textMuted, fontSize: 12.5),
                ),
              ],
            ),
          ),
          const Icon(LucideIcons.chevronRight,
              color: ColiGoTheme.textMuted, size: 20),
        ],
      ),
    );
  }
}
