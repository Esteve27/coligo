import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/ui/coligo_ui.dart';

/// Accueil — **compte unique**. Vraie homepage marketplace : hero, actions de
/// publication, marketplace, accès rapides, confiance/KYC. Style web ColiGo.
class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final user = ref.watch(sessionProvider).user;
    final firstName =
        (user?.firstName.isNotEmpty ?? false) ? user!.firstName : null;

    return Scaffold(
      body: ListView(
        padding: EdgeInsets.zero,
        children: [
          _Hero(firstName: firstName),
          Transform.translate(
            offset: const Offset(0, -18),
            child: const Padding(
              padding: EdgeInsets.symmetric(horizontal: 16),
              child: _PublishBar(),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 2, 16, 28),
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
                const SizedBox(height: 26),
                ColigoSectionTitle(s.tr('Accès rapides', 'Quick access')),
                Row(
                  children: [
                    Expanded(
                      child: _Shortcut(
                        icon: LucideIcons.calendarCheck,
                        label: s.bookings,
                        onTap: () => context.push('/bookings'),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: _Shortcut(
                        icon: LucideIcons.wallet,
                        label: s.wallet,
                        color: ColiGoTheme.secondary,
                        onTap: () => context.push('/wallet'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: _Shortcut(
                        icon: LucideIcons.bell,
                        label: s.notifications,
                        onTap: () => context.push('/notifications'),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: _Shortcut(
                        icon: LucideIcons.lifeBuoy,
                        label: s.support,
                        color: ColiGoTheme.accent,
                        onTap: () => context.push('/support'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 26),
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
        40,
      ),
      decoration: const BoxDecoration(
        gradient: ColiGoTheme.headerGradient,
        borderRadius: BorderRadius.vertical(bottom: Radius.circular(30)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              _pill(s.tr('Voyageur · Expéditeur', 'Traveler · Sender')),
              const Spacer(),
              const Icon(LucideIcons.package, color: Colors.white, size: 24),
            ],
          ),
          const SizedBox(height: 18),
          if (firstName != null)
            Text(
              s.tr('Bonjour $firstName 👋', 'Hi $firstName 👋'),
              style: const TextStyle(
                color: Colors.white,
                fontSize: 15,
                fontWeight: FontWeight.w700,
              ),
            ),
          const SizedBox(height: 4),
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

/// Barre de publication flottante (chevauche le hero) : deux actions clés.
class _PublishBar extends StatelessWidget {
  const _PublishBar();

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: ColiGoTheme.surface,
        borderRadius: BorderRadius.circular(ColiGoTheme.radiusLg),
        border: Border.all(color: ColiGoTheme.border),
        boxShadow: ColiGoTheme.softShadow,
      ),
      child: Row(
        children: [
          Expanded(
            child: _PublishAction(
              icon: LucideIcons.packagePlus,
              label: s.sendParcel,
              onTap: () => context.push('/parcels/new'),
            ),
          ),
          Container(width: 1, height: 42, color: ColiGoTheme.border),
          Expanded(
            child: _PublishAction(
              icon: LucideIcons.plane,
              label: s.publishTrip,
              color: ColiGoTheme.secondary,
              onTap: () => context.push('/trips/new'),
            ),
          ),
        ],
      ),
    );
  }
}

class _PublishAction extends StatelessWidget {
  const _PublishAction({
    required this.icon,
    required this.label,
    required this.onTap,
    this.color = ColiGoTheme.primary,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(14),
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 8),
          child: Column(
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: color.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(icon, color: color, size: 21),
              ),
              const SizedBox(height: 8),
              Text(
                label,
                textAlign: TextAlign.center,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  fontWeight: FontWeight.w800,
                  fontSize: 13,
                  color: ColiGoTheme.textStrong,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Petite tuile d'accès rapide (icône tintée + label).
class _Shortcut extends StatelessWidget {
  const _Shortcut({
    required this.icon,
    required this.label,
    required this.onTap,
    this.color = ColiGoTheme.primary,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return ColigoSectionCard(
      padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 14),
      onTap: onTap,
      child: Row(
        children: [
          Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(icon, color: color, size: 20),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              label,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                fontWeight: FontWeight.w700,
                fontSize: 13.5,
                color: ColiGoTheme.textStrong,
                height: 1.15,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _TrustCard extends StatelessWidget {
  const _TrustCard({required this.verified});
  final bool verified;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final color = verified ? ColiGoTheme.success : ColiGoTheme.primary;
    return ColigoSectionCard(
      onTap: () => context.push('/kyc'),
      child: Row(
        children: [
          Container(
            width: 46,
            height: 46,
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(14),
            ),
            child: Icon(
              verified ? LucideIcons.shieldCheck : LucideIcons.shieldAlert,
              color: color,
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
