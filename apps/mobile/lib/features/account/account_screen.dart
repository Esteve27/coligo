import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/ui/coligo_ui.dart';

/// Compte — **un seul espace** (jamais « espace voyageur/expéditeur »).
/// En-tête profil dégradé + sections groupées (Compte · Activité · Aide).
class AccountScreen extends ConsumerWidget {
  const AccountScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final user = ref.watch(sessionProvider).user;
    final verified = user?.isKycVerified ?? false;

    return Scaffold(
      body: ListView(
        padding: EdgeInsets.zero,
        children: [
          _ProfileHeader(
            name: user?.displayName.isNotEmpty == true
                ? user!.displayName
                : s.coligoMember,
            email: user?.email ?? '',
            phone: user?.phone,
            verified: verified,
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 20, 16, 28),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                ColigoSectionTitle(s.tr('Compte', 'Account')),
                _Group([
                  _Item(LucideIcons.userPen, s.editInfo, () => context.push('/account/edit')),
                  _Item(LucideIcons.shieldCheck, s.verifyIdentity, () => context.push('/kyc')),
                ]),
                const SizedBox(height: 22),
                ColigoSectionTitle(s.tr('Activité', 'Activity')),
                _Group([
                  _Item(LucideIcons.calendarCheck, s.bookings, () => context.push('/bookings')),
                  _Item(LucideIcons.wallet, s.wallet, () => context.push('/wallet')),
                  _Item(LucideIcons.bell, s.notifications, () => context.push('/notifications')),
                ]),
                const SizedBox(height: 22),
                ColigoSectionTitle(s.tr('Aide & infos', 'Help & info')),
                _Group([
                  _Item(LucideIcons.lifeBuoy, s.support, () => context.push('/support')),
                  _Item(LucideIcons.scale, s.legal, () => context.push('/legal')),
                ]),
                const SizedBox(height: 24),
                ColigoSecondaryButton(
                  label: s.logout,
                  icon: LucideIcons.logOut,
                  danger: true,
                  onPressed: () async {
                    await ref.read(sessionProvider.notifier).logout();
                    if (context.mounted) context.go('/login');
                  },
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _ProfileHeader extends StatelessWidget {
  const _ProfileHeader({
    required this.name,
    required this.email,
    required this.verified,
    this.phone,
  });

  final String name;
  final String email;
  final String? phone;
  final bool verified;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return Container(
      width: double.infinity,
      decoration: const BoxDecoration(
        gradient: ColiGoTheme.headerGradient,
        borderRadius: BorderRadius.vertical(bottom: Radius.circular(30)),
      ),
      child: ClipRRect(
        borderRadius: const BorderRadius.vertical(bottom: Radius.circular(30)),
        child: Stack(
          children: [
            Positioned(right: -36, top: -30, child: _bubble(136)),
            Positioned(left: -30, bottom: -44, child: _bubble(110)),
            Padding(
              padding: EdgeInsets.fromLTRB(
                22,
                MediaQuery.of(context).padding.top + 26,
                22,
                26,
              ),
              child: Column(
        children: [
          Row(
            children: [
              Container(
                width: 62,
                height: 62,
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.20),
                  shape: BoxShape.circle,
                  border: Border.all(color: Colors.white.withValues(alpha: 0.5), width: 2),
                ),
                child: const Icon(LucideIcons.user, color: Colors.white, size: 30),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 19,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    if (email.isNotEmpty)
                      Text(
                        email,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          color: Colors.white.withValues(alpha: 0.9),
                          fontSize: 13,
                        ),
                      ),
                    if (phone?.isNotEmpty == true)
                      Text(
                        phone!,
                        style: TextStyle(
                          color: Colors.white.withValues(alpha: 0.9),
                          fontSize: 13,
                        ),
                      ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
            decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: 0.16),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Row(
              children: [
                Icon(
                  verified ? LucideIcons.shieldCheck : LucideIcons.shieldAlert,
                  color: Colors.white,
                  size: 16,
                ),
                const SizedBox(width: 8),
                Text(
                  verified ? s.identityVerified : s.identityNotVerified,
                  style: const TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.w800,
                    fontSize: 12.5,
                  ),
                ),
              ],
            ),
          ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _bubble(double size) => Container(
        width: size,
        height: size,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: Colors.white.withValues(alpha: 0.08),
        ),
      );
}

/// Carte-groupe : plusieurs tuiles séparées par des filets.
class _Group extends StatelessWidget {
  const _Group(this.items);
  final List<_Item> items;

  @override
  Widget build(BuildContext context) {
    return ColigoSectionCard(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      child: Column(
        children: [
          for (var i = 0; i < items.length; i++) ...[
            ColigoListTileCard(
              icon: items[i].icon,
              label: items[i].label,
              onTap: items[i].onTap,
            ),
            if (i != items.length - 1)
              const Divider(height: 1, indent: 54, color: ColiGoTheme.border),
          ],
        ],
      ),
    );
  }
}

class _Item {
  const _Item(this.icon, this.label, this.onTap);
  final IconData icon;
  final String label;
  final VoidCallback onTap;
}
