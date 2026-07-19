import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../shared/i18n/app_strings.dart';

/// Compte — **un seul espace** (jamais « espace voyageur/expéditeur »). Point
/// d'accès aux réglages et actions du compte.
class AccountScreen extends ConsumerWidget {
  const AccountScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final user = ref.watch(sessionProvider).user;

    final items = <_AccountItem>[
      _AccountItem(LucideIcons.edit, s.editInfo, () => context.push('/account/edit')),
      _AccountItem(LucideIcons.shieldCheck, s.verifyIdentity, () => context.push('/kyc')),
      _AccountItem(LucideIcons.wallet, s.wallet, () => context.push('/wallet')),
      _AccountItem(LucideIcons.calendar, s.bookings, () => context.push('/bookings')),
      _AccountItem(LucideIcons.bell, s.notifications, () => context.push('/notifications')),
      _AccountItem(LucideIcons.lifeBuoy, s.support, () => context.push('/support')),
      _AccountItem(LucideIcons.scale, s.legal, () => context.push('/legal')),
    ];

    return Scaffold(
      appBar: AppBar(title: Text(s.navAccount)),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: ColiGoTheme.surface,
              borderRadius: BorderRadius.circular(ColiGoTheme.radiusCard),
              border: Border.all(color: ColiGoTheme.border),
              boxShadow: ColiGoTheme.softShadow,
            ),
            child: Row(
              children: [
                const CircleAvatar(
                  radius: 26,
                  backgroundColor: Color(0xFFEAF4FF),
                  child: Icon(LucideIcons.user, color: ColiGoTheme.primary),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        user?.displayName.isNotEmpty == true
                            ? user!.displayName
                            : s.tr('Membre ColiGo', 'ColiGo member'),
                        style: const TextStyle(
                          fontWeight: FontWeight.w800,
                          fontSize: 16,
                          color: ColiGoTheme.textStrong,
                        ),
                      ),
                      if (user?.email != null)
                        Text(
                          user!.email,
                          style: const TextStyle(
                            color: ColiGoTheme.textMuted,
                            fontSize: 13,
                          ),
                        ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          ...items.map(
            (item) => Card(
              margin: const EdgeInsets.only(bottom: 10),
              child: ListTile(
                leading: Icon(item.icon, color: ColiGoTheme.primary),
                title: Text(item.label),
                trailing: const Icon(LucideIcons.chevronRight, size: 18),
                onTap: item.onTap,
              ),
            ),
          ),
          const SizedBox(height: 8),
          OutlinedButton.icon(
            style: OutlinedButton.styleFrom(foregroundColor: ColiGoTheme.danger),
            onPressed: () async {
              await ref.read(sessionProvider.notifier).logout();
              if (context.mounted) context.go('/login');
            },
            icon: const Icon(LucideIcons.logOut, size: 18),
            label: Text(s.logout),
          ),
        ],
      ),
    );
  }
}

class _AccountItem {
  const _AccountItem(this.icon, this.label, this.onTap);
  final IconData icon;
  final String label;
  final VoidCallback onTap;
}
