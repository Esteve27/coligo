import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/ui/coligo_ui.dart';
import '../../shared/widgets/state_views.dart';
import 'widgets/trip_card.dart';

/// Mes trajets — accessible à **tout** compte (KYC requis pour publier, pas un
/// type de compte). Réf. web `/trips`. Charge `GET /trips` et filtre sur le
/// voyageur courant.
class TripsScreen extends ConsumerWidget {
  const TripsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final trips = ref.watch(myTripsProvider);

    return Scaffold(
      // Un seul appel à l'action : le FAB n'apparaît que si la liste est
      // remplie (l'état vide porte déjà son propre CTA).
      floatingActionButton: (trips.valueOrNull?.isNotEmpty ?? false)
          ? FloatingActionButton.extended(
              onPressed: () => context.push('/trips/new'),
              icon: const Icon(LucideIcons.plus),
              label: Text(s.createTrip),
            )
          : null,
      body: Column(
        children: [
          ColigoPremiumHeader(
            kind: ColigoHeaderKind.list,
            title: s.navTrips,
            subtitle: s.tr('Vos trajets publiés et l’espace disponible.',
                'Your published trips and available space.'),
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () => ref.refresh(myTripsProvider.future),
              child: trips.when(
                loading: () => const LoadingView(),
                error: (_, __) => ErrorStateView(
                  message: s.loadError,
                  onRetry: () => ref.invalidate(myTripsProvider),
                ),
                data: (items) {
                  if (items.isEmpty) {
                    return RefreshableCenter(
                      child: EmptyStateView(
                        icon: LucideIcons.navigation,
                        title: s.noTripsTitle,
                        subtitle: s.noTripsSubtitle,
                        actionLabel: s.createTrip,
                        onAction: () => context.push('/trips/new'),
                        hint: s.tr(
                            'Publier un trajet requiert une identité vérifiée. Rentabilisez l’espace disponible de vos voyages.',
                            'Publishing a trip requires a verified identity. Monetize your trips’ spare space.'),
                      ),
                    );
                  }
                  return ListView.builder(
                    padding: const EdgeInsets.fromLTRB(16, 16, 16, 96),
                    itemCount: items.length,
                    itemBuilder: (_, i) => TripCard(
                      trip: items[i],
                      onTap: () => context.push(
                        '/trips/${items[i].id}',
                        extra: items[i],
                      ),
                    ),
                  );
                },
              ),
            ),
          ),
        ],
      ),
    );
  }
}
