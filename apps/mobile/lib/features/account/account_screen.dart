import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../shared/design_system/colitrip_design_system.dart';
import '../../shared/i18n/app_strings.dart';

/// Compte (PHASE 91-G) — refonte « Ligne claire ». **Un seul espace** (jamais
/// « espace voyageur/expéditeur »). En-tête profil sobre (aucun dégradé) puis
/// listes légères groupées par section ; déconnexion isolée et destructive.
class AccountScreen extends ConsumerWidget {
  const AccountScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final user = ref.watch(sessionProvider).user;
    final verified = user?.isKycVerified ?? false;
    final name = (user?.displayName.trim().isNotEmpty == true)
        ? user!.displayName.trim()
        : s.coligoMember;

    return Scaffold(
      backgroundColor: ColiTripColors.appBackground,
      body: SafeArea(
        bottom: false,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(
            ColiTripSpacing.screenHMargin,
            ColiTripSpacing.s16,
            ColiTripSpacing.screenHMargin,
            ColiTripSpacing.s32,
          ),
          children: [
            // A — profil.
            _ProfileHeader(name: name, email: user?.email ?? '', verified: verified),
            const SizedBox(height: ColiTripSpacing.s24),

            // B — compte & identité.
            ColiTripSection(
              title: s.tr('Compte', 'Account'),
              child: _Group([
                _navItem(LucideIcons.userPen, s.editInfo,
                    () => context.push('/account/edit')),
                _navItem(LucideIcons.shieldCheck, s.verifyIdentity,
                    () => context.push('/kyc')),
              ]),
            ),
            const SizedBox(height: ColiTripSpacing.s24),

            // C/D — activité & communication.
            ColiTripSection(
              title: s.tr('Activité', 'Activity'),
              child: _Group([
                _navItem(LucideIcons.calendarCheck, s.bookings,
                    () => context.push('/bookings')),
                _navItem(LucideIcons.wallet, s.wallet,
                    () => context.push('/wallet')),
                _navItem(LucideIcons.bell, s.notifications,
                    () => context.push('/notifications')),
              ]),
            ),
            const SizedBox(height: ColiTripSpacing.s24),

            // E/F — aide & légal.
            ColiTripSection(
              title: s.tr('Aide & infos', 'Help & info'),
              child: _Group([
                _navItem(LucideIcons.lifeBuoy, s.support,
                    () => context.push('/support')),
                _navItem(LucideIcons.scale, s.legal, () => context.push('/legal')),
              ]),
            ),
            const SizedBox(height: ColiTripSpacing.s32),

            // G — déconnexion (isolée, destructive).
            ColiTripDangerButton(
              label: s.logout,
              icon: LucideIcons.logOut,
              onPressed: () async {
                await ref.read(sessionProvider.notifier).logout();
                if (context.mounted) context.go('/login');
              },
            ),
          ],
        ),
      ),
    );
  }

  _NavItem _navItem(IconData icon, String label, VoidCallback onTap) =>
      _NavItem(icon: icon, label: label, onTap: onTap);
}

/// En-tête profil : avatar (initiales), nom, email, statut KYC, accès Modifier.
class _ProfileHeader extends StatelessWidget {
  const _ProfileHeader({
    required this.name,
    required this.email,
    required this.verified,
  });

  final String name;
  final String email;
  final bool verified;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final initials = _initials(name);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Container(
              width: 56,
              height: 56,
              alignment: Alignment.center,
              decoration: const BoxDecoration(
                color: ColiTripColors.brandPrimarySoft,
                shape: BoxShape.circle,
              ),
              child: Text(initials,
                  style: ColiTripTypography.sectionTitle
                      .copyWith(color: ColiTripColors.brandPrimary)),
            ),
            const SizedBox(width: ColiTripSpacing.s16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(name,
                      style: ColiTripTypography.sectionTitle,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis),
                  if (email.isNotEmpty)
                    Text(email,
                        style: ColiTripTypography.bodySmall,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: ColiTripSpacing.s12),
        Align(
          alignment: Alignment.centerLeft,
          child: FittedBox(
            fit: BoxFit.scaleDown,
            child: ColiTripStatusBadge(
              label: verified ? s.identityVerified : s.identityNotVerified,
              tone: verified ? ColiTripTone.success : ColiTripTone.neutral,
            ),
          ),
        ),
      ],
    );
  }

  static String _initials(String name) {
    final parts = name.trim().split(RegExp(r'\s+')).where((p) => p.isNotEmpty);
    if (parts.isEmpty) return '?';
    return parts.take(2).map((p) => p[0]).join().toUpperCase();
  }
}

/// Groupe de lignes de navigation, séparées par des filets discrets (surface
/// blanche unique — pas une carte par ligne).
class _Group extends StatelessWidget {
  const _Group(this.items);

  final List<_NavItem> items;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: const BoxDecoration(
        color: ColiTripColors.surfacePrimary,
        borderRadius: ColiTripRadius.cardAll,
        border: ColiTripBorders.allSubtle,
      ),
      child: Column(
        children: [
          for (var i = 0; i < items.length; i++) ...[
            if (i > 0)
              const Divider(
                  height: 1, indent: 56, color: ColiTripColors.borderSubtle),
            items[i],
          ],
        ],
      ),
    );
  }
}

class _NavItem extends StatelessWidget {
  const _NavItem(
      {required this.icon, required this.label, required this.onTap});

  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return ColiTripListItem(
      title: label,
      onTap: onTap,
      leading: Container(
        width: 36,
        height: 36,
        alignment: Alignment.center,
        decoration: const BoxDecoration(
          color: ColiTripColors.surfaceSecondary,
          shape: BoxShape.circle,
        ),
        child: Icon(icon,
            size: ColiTripIconSizes.inline, color: ColiTripColors.inkSecondary),
      ),
      trailing: const Icon(LucideIcons.chevronRight,
          size: ColiTripIconSizes.inline, color: ColiTripColors.inkTertiary),
    );
  }
}
