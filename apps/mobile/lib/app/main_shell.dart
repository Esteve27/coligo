import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../features/account/account_screen.dart';
import '../features/home/home_screen.dart';
import '../features/messages/message_providers.dart';
import '../features/messages/messages_screen.dart';
import '../features/parcels/parcels_screen.dart';
import '../features/trips/trips_screen.dart';
import '../shared/design_system/colitrip_design_system.dart';
import '../shared/i18n/app_strings.dart';
import 'shell_controller.dart';

/// Coquille principale avec navigation basse — **compte unique** : le menu est
/// identique pour tous (aucune branche de rôle).
///
/// Onglets : Accueil · Mes colis · Mes trajets · Messages · Compte.
/// L'index actif est piloté par [shellTabProvider] (**source de vérité unique**
/// de l'onglet ; les onglets ne sont pas routés par URL). L'accueil peut
/// basculer vers Messages / Compte via ce même provider.
///
/// Navigation « Ligne claire » (PHASE 91-B) : [ColiTripBottomNav] — surface
/// claire intégrée, filet supérieur, indicateur actif discret (pas de capsule),
/// aucun dégradé ni ombre lourde. L'état de chaque onglet est conservé par
/// l'[IndexedStack].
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
    // Badge Messages : dérivé de la liste déjà chargée (aucun appel réseau
    // supplémentaire émis par le shell).
    final unreadMessages = ref.watch(messagesUnreadCountProvider);

    return Scaffold(
      body: IndexedStack(index: index, children: _tabs),
      bottomNavigationBar: ColiTripBottomNav(
        currentIndex: index,
        // Re-toucher l'onglet actif = no-op (aucune route empilée, aucun
        // rebuild inutile) ; un autre onglet ouvre son écran racine conservé.
        onSelect: (i) {
          if (i != index) {
            ref.read(shellTabProvider.notifier).state = i;
          }
        },
        destinations: [
          ColiTripNavDestination(
            icon: LucideIcons.house,
            activeIcon: LucideIcons.house,
            label: s.navHome,
          ),
          ColiTripNavDestination(
            icon: LucideIcons.package,
            activeIcon: LucideIcons.package,
            label: s.navParcels,
          ),
          ColiTripNavDestination(
            icon: LucideIcons.plane,
            activeIcon: LucideIcons.plane,
            label: s.navTrips,
          ),
          ColiTripNavDestination(
            icon: LucideIcons.messageSquare,
            activeIcon: LucideIcons.messageSquare,
            label: s.navMessages,
            badgeCount: unreadMessages,
          ),
          ColiTripNavDestination(
            icon: LucideIcons.circleUser,
            activeIcon: LucideIcons.circleUser,
            label: s.navAccount,
          ),
        ],
      ),
    );
  }
}
