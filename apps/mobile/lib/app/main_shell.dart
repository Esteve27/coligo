import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../features/account/account_screen.dart';
import '../features/home/home_screen.dart';
import '../features/messages/messages_screen.dart';
import '../features/parcels/parcels_screen.dart';
import '../features/trips/trips_screen.dart';
import '../shared/i18n/app_strings.dart';
import 'shell_controller.dart';
import 'theme.dart';

/// Coquille principale avec navigation basse — **compte unique** : le menu est
/// identique pour tous (aucune branche de rôle).
///
/// Onglets : Accueil · Mes colis · Mes trajets · Messages · Compte.
/// L'index actif est piloté par [shellTabProvider] (état UI), afin que l'accueil
/// puisse basculer vers Messages / Compte.
class MainShell extends ConsumerWidget {
  const MainShell({super.key});

  static const _tabs = [
    HomeScreen(),
    ParcelsScreen(),
    TripsScreen(),
    MessagesScreen(),
    AccountScreen(),
  ];

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final index = ref.watch(shellTabProvider);

    return Scaffold(
      body: IndexedStack(index: index, children: _tabs),
      bottomNavigationBar: Container(
        decoration: BoxDecoration(
          color: ColiGoTheme.surface,
          borderRadius: const BorderRadius.vertical(top: Radius.circular(22)),
          boxShadow: [
            BoxShadow(
              color: const Color(0xFF0B2545).withValues(alpha: 0.08),
              blurRadius: 20,
              offset: const Offset(0, -6),
            ),
          ],
        ),
        child: ClipRRect(
          borderRadius: const BorderRadius.vertical(top: Radius.circular(22)),
          child: NavigationBar(
            selectedIndex: index,
            onDestinationSelected: (i) =>
                ref.read(shellTabProvider.notifier).state = i,
            destinations: [
              NavigationDestination(
                icon: const Icon(LucideIcons.house),
                selectedIcon: const Icon(LucideIcons.house),
                label: s.navHome,
              ),
              NavigationDestination(
                icon: const Icon(LucideIcons.package),
                label: s.navParcels,
              ),
              NavigationDestination(
                icon: const Icon(LucideIcons.plane),
                label: s.navTrips,
              ),
              NavigationDestination(
                icon: const Icon(LucideIcons.messageSquare),
                label: s.navMessages,
              ),
              NavigationDestination(
                icon: const Icon(LucideIcons.circleUser),
                label: s.navAccount,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
