import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../shared/design_system/colitrip_design_system.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/status/booking_presentation.dart';
import 'widgets/booking_card.dart';

/// Filtre de la liste « Mes réservations » — classification fiable fondée sur
/// les statuts backend réels (voir [bookingBucket]). Aucun filtre « À accepter »
/// (l'acceptation n'existe pas sur mobile).
enum _BookingFilter { all, toDo, ongoing, done }

/// Mes réservations (PHASE 91-F) — refonte « Ligne claire ». `GET /bookings`
/// (déjà scopé au compte). Lecture de liste ; les actions vivent dans le détail.
class BookingsScreen extends ConsumerStatefulWidget {
  const BookingsScreen({super.key});

  @override
  ConsumerState<BookingsScreen> createState() => _BookingsScreenState();
}

class _BookingsScreenState extends ConsumerState<BookingsScreen> {
  _BookingFilter _filter = _BookingFilter.all;

  bool _matches(BookingBucket bucket) {
    switch (_filter) {
      case _BookingFilter.all:
        return true;
      case _BookingFilter.toDo:
        return bucket == BookingBucket.toDo;
      case _BookingFilter.ongoing:
        return bucket == BookingBucket.ongoing;
      case _BookingFilter.done:
        return bucket == BookingBucket.done;
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final bookings = ref.watch(myBookingsProvider);
    final myId = ref.watch(sessionProvider).user?.id;

    return Scaffold(
      backgroundColor: ColiTripColors.appBackground,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            ColiTripScreenHeader(
              title: s.bookings,
              subtitle: s.bookingsSubtitle,
            ),
            Expanded(
              child: bookings.when(
                loading: () => const _BookingListSkeleton(),
                error: (_, __) => ColiTripErrorState(
                  title: s.loadError,
                  onRetry: () => ref.invalidate(myBookingsProvider),
                  retryLabel: s.retry,
                ),
                data: (items) {
                  if (items.isEmpty) {
                    return RefreshIndicator(
                      onRefresh: () => ref.refresh(myBookingsProvider.future),
                      child: ListView(
                        children: [
                          SizedBox(
                            height: MediaQuery.sizeOf(context).height * 0.62,
                            child: _EmptyBookings(
                              onExplore: () => context.push('/travelers'),
                            ),
                          ),
                        ],
                      ),
                    );
                  }
                  final filtered =
                      items.where((b) => _matches(bookingBucket(b, myId))).toList();
                  return Column(
                    children: [
                      _FilterBar(
                        filter: _filter,
                        onChanged: (f) => setState(() => _filter = f),
                      ),
                      Expanded(
                        child: RefreshIndicator(
                          onRefresh: () =>
                              ref.refresh(myBookingsProvider.future),
                          child: filtered.isEmpty
                              ? ListView(
                                  children: [
                                    Padding(
                                      padding: const EdgeInsets.only(top: 80),
                                      child: Center(
                                        child: Text(
                                          s.bookingFilterEmpty,
                                          style: ColiTripTypography.bodyMedium,
                                        ),
                                      ),
                                    ),
                                  ],
                                )
                              : ListView.builder(
                                  padding: const EdgeInsets.fromLTRB(
                                    ColiTripSpacing.screenHMargin,
                                    ColiTripSpacing.s16,
                                    ColiTripSpacing.screenHMargin,
                                    ColiTripSpacing.s24,
                                  ),
                                  itemCount: filtered.length,
                                  itemBuilder: (_, i) => BookingCard(
                                    booking: filtered[i],
                                    needsAction:
                                        bookingNeedsMyAction(filtered[i], myId),
                                    onTap: () => context
                                        .push('/bookings/${filtered[i].id}'),
                                  ),
                                ),
                        ),
                      ),
                    ],
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Barre de filtres (Toutes / À traiter / En cours / Terminées).
class _FilterBar extends StatelessWidget {
  const _FilterBar({required this.filter, required this.onChanged});

  final _BookingFilter filter;
  final ValueChanged<_BookingFilter> onChanged;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    Widget chip(String label, _BookingFilter value) => Padding(
          padding: const EdgeInsets.only(right: ColiTripSpacing.s8),
          child: ColiTripFilterChip(
            label: label,
            selected: filter == value,
            onSelected: (_) => onChanged(value),
          ),
        );

    return Padding(
      padding: const EdgeInsets.fromLTRB(
        ColiTripSpacing.screenHMargin,
        ColiTripSpacing.s4,
        ColiTripSpacing.screenHMargin,
        ColiTripSpacing.s8,
      ),
      child: Wrap(
        children: [
          chip(s.bookingFilterAll, _BookingFilter.all),
          chip(s.bookingFilterTodo, _BookingFilter.toDo),
          chip(s.bookingFilterOngoing, _BookingFilter.ongoing),
          chip(s.bookingFilterDone, _BookingFilter.done),
        ],
      ),
    );
  }
}

/// État vide pédagogique : accès à la marketplace (action existante).
class _EmptyBookings extends StatelessWidget {
  const _EmptyBookings({required this.onExplore});

  final VoidCallback onExplore;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(ColiTripSpacing.s32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const SizedBox(
              width: 180,
              child: ColiTripRouteLine(
                points: [
                  ColiTripRoutePoint(
                      label: 'A', state: ColiTripNodeState.active),
                  ColiTripRoutePoint(
                      label: 'B', state: ColiTripNodeState.future),
                ],
              ),
            ),
            const SizedBox(height: ColiTripSpacing.s24),
            Text(
              s.noBookingsTitle,
              style: ColiTripTypography.sectionTitle,
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: ColiTripSpacing.s8),
            Text(
              s.noBookingsSubtitle,
              style: ColiTripTypography.bodyMedium,
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: ColiTripSpacing.s24),
            ColiTripPrimaryButton(
              label: s.findTravelers,
              icon: LucideIcons.navigation,
              expanded: false,
              onPressed: onExplore,
            ),
          ],
        ),
      ),
    );
  }
}

/// Squelette de liste pendant le premier chargement.
class _BookingListSkeleton extends StatelessWidget {
  const _BookingListSkeleton();

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(
        ColiTripSpacing.screenHMargin,
        ColiTripSpacing.s16,
        ColiTripSpacing.screenHMargin,
        ColiTripSpacing.s24,
      ),
      children: List.generate(
        4,
        (_) => const Padding(
          padding: EdgeInsets.only(bottom: ColiTripSpacing.s12),
          child: ColiTripObjectCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(child: ColiTripSkeleton(height: 14)),
                    SizedBox(width: ColiTripSpacing.s12),
                    ColiTripSkeleton(width: 64, height: 20),
                  ],
                ),
                SizedBox(height: ColiTripSpacing.s16),
                ColiTripSkeleton(height: 12),
                SizedBox(height: ColiTripSpacing.s8),
                ColiTripSkeleton(width: 160, height: 12),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
