import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../features/account/account_screen.dart';
import '../features/home/home_screen.dart';
import '../features/messages/messages_screen.dart';
import '../features/parcels/parcels_screen.dart';
import '../features/trips/trips_screen.dart';
import '../shared/i18n/app_strings.dart';

/// Coquille principale avec navigation basse — **compte unique** : le menu est
/// identique pour tous (aucune branche de rôle).
///
/// Onglets : Accueil · Mes colis · Mes trajets · Messages · Compte.
class MainShell extends StatefulWidget {
  const MainShell({super.key});

  @override
  State<MainShell> createState() => _MainShellState();
}

class _MainShellState extends State<MainShell> {
  int _index = 0;

  static const _tabs = [
    HomeScreen(),
    ParcelsScreen(),
    TripsScreen(),
    MessagesScreen(),
    AccountScreen(),
  ];

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);

    return Scaffold(
      body: IndexedStack(index: _index, children: _tabs),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: (i) => setState(() => _index = i),
        destinations: [
          NavigationDestination(
            icon: const Icon(LucideIcons.home),
            label: s.navHome,
          ),
          NavigationDestination(
            icon: const Icon(LucideIcons.package),
            label: s.navParcels,
          ),
          NavigationDestination(
            icon: const Icon(LucideIcons.navigation),
            label: s.navTrips,
          ),
          NavigationDestination(
            icon: const Icon(LucideIcons.messageSquare),
            label: s.navMessages,
          ),
          NavigationDestination(
            icon: const Icon(LucideIcons.user),
            label: s.navAccount,
          ),
        ],
      ),
    );
  }
}
