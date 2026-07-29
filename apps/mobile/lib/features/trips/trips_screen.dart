import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../shared/design_system/colitrip_design_system.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/models/trip.dart';
import 'widgets/trip_card.dart';

/// Filtre de la liste « Mes trajets ». Classification fiable à partir des
/// statuts backend + date de départ : à venir vs terminés.
enum _TripFilter { all, upcoming, done }

const _terminalTripStatuses = {'completed', 'cancelled', 'expired'};

/// Mes trajets (PHASE 91-E) — refonte « Ligne claire ». Tout compte peut publier
/// (le backend exige une identité vérifiée — pas un type de compte). Charge
/// `GET /trips` (filtré voyageur côté client via [myTripsProvider]). En-tête
/// sobre, filtres, skeleton, vide pédagogique, erreur locale, pull-to-refresh,
/// CTA « Publier un trajet » accessible au pouce.
class TripsScreen extends ConsumerStatefulWidget {
  const TripsScreen({super.key});

  @override
  ConsumerState<TripsScreen> createState() => _TripsScreenState();
}

class _TripsScreenState extends ConsumerState<TripsScreen> {
  _TripFilter _filter = _TripFilter.all;

  bool _isTerminal(Trip t) =>
      _terminalTripStatuses.contains(t.status) ||
      (t.departureDate != null &&
          t.departureDate!.isBefore(_today()));

  static DateTime _today() {
    final n = DateTime.now();
    return DateTime(n.year, n.month, n.day);
  }

  bool _matches(Trip t) {
    switch (_filter) {
      case _TripFilter.all:
        return true;
      case _TripFilter.upcoming:
        return !_isTerminal(t);
      case _TripFilter.done:
        return _isTerminal(t);
    }
  }

  void _openCreate() => context.push('/trips/new');

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final trips = ref.watch(myTripsProvider);
    final hasItems = trips.valueOrNull?.isNotEmpty ?? false;

    return Scaffold(
      backgroundColor: ColiTripColors.appBackground,
      bottomNavigationBar: hasItems ? _PublishTripBar(onTap: _openCreate) : null,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            ColiTripScreenHeader(
              title: s.navTrips,
              subtitle: s.tripsSubtitle,
            ),
            Expanded(
              child: trips.when(
                loading: () => const _TripListSkeleton(),
                error: (_, __) => ColiTripErrorState(
                  title: s.loadError,
                  onRetry: () => ref.invalidate(myTripsProvider),
                  retryLabel: s.retry,
                ),
                data: (items) {
                  if (items.isEmpty) {
                    return RefreshIndicator(
                      onRefresh: () => ref.refresh(myTripsProvider.future),
                      child: ListView(
                        children: [
                          SizedBox(
                            height: MediaQuery.sizeOf(context).height * 0.62,
                            child: _EmptyTrips(onPublish: _openCreate),
                          ),
                        ],
                      ),
                    );
                  }
                  final filtered = items.where(_matches).toList();
                  return Column(
                    children: [
                      _FilterBar(
                        filter: _filter,
                        onChanged: (f) => setState(() => _filter = f),
                      ),
                      Expanded(
                        child: RefreshIndicator(
                          onRefresh: () => ref.refresh(myTripsProvider.future),
                          child: filtered.isEmpty
                              ? ListView(
                                  children: [
                                    Padding(
                                      padding: const EdgeInsets.only(top: 80),
                                      child: Center(
                                        child: Text(
                                          s.tripFilterEmpty,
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
                                  itemBuilder: (_, i) => TripCard(
                                    trip: filtered[i],
                                    onTap: () => context.push(
                                      '/trips/${filtered[i].id}',
                                      extra: filtered[i],
                                    ),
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

/// Barre de filtres (Tous / À venir / Terminés).
class _FilterBar extends StatelessWidget {
  const _FilterBar({required this.filter, required this.onChanged});

  final _TripFilter filter;
  final ValueChanged<_TripFilter> onChanged;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    Widget chip(String label, _TripFilter value) => Padding(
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
          chip(s.tripFilterAll, _TripFilter.all),
          chip(s.tripFilterUpcoming, _TripFilter.upcoming),
          chip(s.tripFilterDone, _TripFilter.done),
        ],
      ),
    );
  }
}

/// CTA persistant « Publier un trajet ».
class _PublishTripBar extends StatelessWidget {
  const _PublishTripBar({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return DecoratedBox(
      decoration: const BoxDecoration(
        color: ColiTripColors.appBackground,
        border: Border(top: ColiTripBorders.subtle),
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            ColiTripSpacing.screenHMargin,
            ColiTripSpacing.s12,
            ColiTripSpacing.screenHMargin,
            ColiTripSpacing.s12,
          ),
          child: ColiTripPrimaryButton(
            label: s.publishTripCta,
            icon: LucideIcons.plus,
            onPressed: onTap,
          ),
        ),
      ),
    );
  }
}

/// État vide pédagogique (ligne de trajet comme signature graphique minimale).
class _EmptyTrips extends StatelessWidget {
  const _EmptyTrips({required this.onPublish});

  final VoidCallback onPublish;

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
              s.noTripsTitle,
              style: ColiTripTypography.sectionTitle,
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: ColiTripSpacing.s8),
            Text(
              s.noTripsSubtitle,
              style: ColiTripTypography.bodyMedium,
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: ColiTripSpacing.s24),
            ColiTripPrimaryButton(
              label: s.publishFirstTrip,
              icon: LucideIcons.plus,
              expanded: false,
              onPressed: onPublish,
            ),
          ],
        ),
      ),
    );
  }
}

/// Squelette de liste pendant le premier chargement.
class _TripListSkeleton extends StatelessWidget {
  const _TripListSkeleton();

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
