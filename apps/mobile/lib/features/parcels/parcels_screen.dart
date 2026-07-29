import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/ui/coligo_ui.dart';
import '../../shared/widgets/state_views.dart';
import 'widgets/parcel_card.dart';

/// Mes colis — accessible à **tout** compte (compte unique). Réf. web `/parcels`.
/// Charge `GET /parcels` et filtre sur le propriétaire courant.
class ParcelsScreen extends ConsumerWidget {
  const ParcelsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final parcels = ref.watch(myParcelsProvider);

    return Scaffold(
      // Un seul appel à l'action : le FAB n'apparaît que si la liste est
      // remplie (l'état vide porte déjà son propre CTA).
      floatingActionButton: (parcels.valueOrNull?.isNotEmpty ?? false)
          ? FloatingActionButton.extended(
              onPressed: () => context.push('/parcels/new'),
              icon: const Icon(LucideIcons.plus),
              label: Text(s.createParcel),
            )
          : null,
      body: Column(
        children: [
          ColigoPremiumHeader(
            kind: ColigoHeaderKind.list,
            title: s.navParcels,
            subtitle: s.tr('Vos colis publiés et leur statut.',
                'Your published parcels and their status.'),
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () => ref.refresh(myParcelsProvider.future),
              child: parcels.when(
                loading: () => const LoadingView(),
                error: (_, __) => ErrorStateView(
                  message: s.loadError,
                  onRetry: () => ref.invalidate(myParcelsProvider),
                ),
                data: (items) {
                  if (items.isEmpty) {
                    return RefreshableCenter(
                      child: EmptyStateView(
                        icon: LucideIcons.package,
                        title: s.noParcelsTitle,
                        subtitle: s.noParcelsSubtitle,
                        actionLabel: s.createParcel,
                        onAction: () => context.push('/parcels/new'),
                        hint: s.tr(
                            'Un colis publié devient visible par les voyageurs sur des trajets compatibles.',
                            'A published parcel becomes visible to travelers on matching trips.'),
                      ),
                    );
                  }
                  return ListView.builder(
                    padding: const EdgeInsets.fromLTRB(16, 16, 16, 96),
                    itemCount: items.length,
                    itemBuilder: (_, i) => ParcelCard(
                      parcel: items[i],
                      onTap: () => context.push(
                        '/parcels/${items[i].id}',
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
