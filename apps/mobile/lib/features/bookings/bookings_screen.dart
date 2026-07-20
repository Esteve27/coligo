import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/ui/coligo_ui.dart';
import '../../shared/widgets/state_views.dart';
import 'widgets/booking_card.dart';

/// Mes réservations — `GET /bookings` (déjà scopé au compte). Lecture seule :
/// aucune action de paiement dans cette phase. Réf. web `/bookings`.
class BookingsScreen extends ConsumerWidget {
  const BookingsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final bookings = ref.watch(myBookingsProvider);

    return Scaffold(
      body: Column(
        children: [
          ColigoPremiumHeader(
            title: s.bookings,
            subtitle: s.tr('Suivez l’avancement de vos échanges.',
                'Track the progress of your exchanges.'),
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () => ref.refresh(myBookingsProvider.future),
              child: bookings.when(
                loading: () => const LoadingView(),
                error: (_, __) => ErrorStateView(
                  message: s.loadError,
                  onRetry: () => ref.invalidate(myBookingsProvider),
                ),
                data: (items) {
                  if (items.isEmpty) {
                    return RefreshableCenter(
                      child: EmptyStateView(
                        icon: LucideIcons.calendarCheck,
                        title: s.noBookingsTitle,
                        subtitle: s.noBookingsSubtitle,
                        actionLabel: s.findTravelers,
                        onAction: () => context.push('/travelers'),
                        hint: s.tr(
                            'Choisissez un trajet, sélectionnez l’un de vos colis publiés, et suivez la livraison ici.',
                            'Pick a trip, select one of your published parcels, and track delivery here.'),
                      ),
                    );
                  }
                  return ListView.builder(
                    padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
                    itemCount: items.length,
                    itemBuilder: (_, i) => BookingCard(
                      booking: items[i],
                      onTap: () => context.push('/bookings/${items[i].id}'),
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
