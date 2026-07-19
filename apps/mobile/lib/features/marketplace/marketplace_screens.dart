import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/widgets/state_views.dart';
import '../parcels/widgets/parcel_card.dart';
import '../trips/widgets/trip_card.dart';

/// Trouver des voyageurs (trajets publiés par les autres membres).
/// Réf. web `/travelers`. **Aucune réservation ici** (PHASE 69).
class TravelersScreen extends ConsumerStatefulWidget {
  const TravelersScreen({super.key});

  @override
  ConsumerState<TravelersScreen> createState() => _TravelersScreenState();
}

class _TravelersScreenState extends ConsumerState<TravelersScreen> {
  String? _departure;
  String? _arrival;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final trips = ref.watch(marketplaceTripsProvider);

    return Scaffold(
      appBar: AppBar(title: Text(s.findTravelers)),
      body: RefreshIndicator(
        onRefresh: () => ref.refresh(marketplaceTripsProvider.future),
        child: trips.when(
          loading: () => const LoadingView(),
          error: (_, __) => ErrorStateView(
            message: s.loadError,
            onRetry: () => ref.invalidate(marketplaceTripsProvider),
          ),
          data: (all) {
            final filtered = all
                .where((t) => _matches(t.departureCountry, _departure))
                .where((t) => _matches(t.arrivalCountry, _arrival))
                .toList();
            return Column(
              children: [
                _CountryFilterBar(
                  departures: _distinct(all.map((t) => t.departureCountry)),
                  arrivals: _distinct(all.map((t) => t.arrivalCountry)),
                  departure: _departure,
                  arrival: _arrival,
                  onDeparture: (v) => setState(() => _departure = v),
                  onArrival: (v) => setState(() => _arrival = v),
                ),
                Expanded(
                  child: filtered.isEmpty
                      ? RefreshableCenter(
                          child: EmptyStateView(
                            icon: LucideIcons.navigation,
                            title: s.noTravelersTitle,
                            subtitle: s.noTravelersSubtitle,
                          ),
                        )
                      : ListView.builder(
                          padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                          itemCount: filtered.length,
                          itemBuilder: (_, i) => TripCard(
                            trip: filtered[i],
                            showTraveler: true,
                            trailing: const _BookingSoonButton(),
                          ),
                        ),
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}

/// Trouver des expéditeurs (colis publiés par les autres membres).
/// Réf. web `/senders`. **Aucune réservation ici** (PHASE 69).
class SendersScreen extends ConsumerStatefulWidget {
  const SendersScreen({super.key});

  @override
  ConsumerState<SendersScreen> createState() => _SendersScreenState();
}

class _SendersScreenState extends ConsumerState<SendersScreen> {
  String? _departure;
  String? _arrival;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final parcels = ref.watch(marketplaceParcelsProvider);

    return Scaffold(
      appBar: AppBar(title: Text(s.findSenders)),
      body: RefreshIndicator(
        onRefresh: () => ref.refresh(marketplaceParcelsProvider.future),
        child: parcels.when(
          loading: () => const LoadingView(),
          error: (_, __) => ErrorStateView(
            message: s.loadError,
            onRetry: () => ref.invalidate(marketplaceParcelsProvider),
          ),
          data: (all) {
            final filtered = all
                .where((p) => _matches(p.departureCountry, _departure))
                .where((p) => _matches(p.arrivalCountry, _arrival))
                .toList();
            return Column(
              children: [
                _CountryFilterBar(
                  departures: _distinct(all.map((p) => p.departureCountry)),
                  arrivals: _distinct(all.map((p) => p.arrivalCountry)),
                  departure: _departure,
                  arrival: _arrival,
                  onDeparture: (v) => setState(() => _departure = v),
                  onArrival: (v) => setState(() => _arrival = v),
                ),
                Expanded(
                  child: filtered.isEmpty
                      ? RefreshableCenter(
                          child: EmptyStateView(
                            icon: LucideIcons.package,
                            title: s.noSendersTitle,
                            subtitle: s.noSendersSubtitle,
                          ),
                        )
                      : ListView.builder(
                          padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                          itemCount: filtered.length,
                          itemBuilder: (_, i) => ParcelCard(
                            parcel: filtered[i],
                            trailing: const _BookingSoonButton(),
                          ),
                        ),
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}

bool _matches(String? value, String? filter) =>
    filter == null || filter.isEmpty || value == filter;

List<String> _distinct(Iterable<String?> values) {
  final set = values.whereType<String>().where((v) => v.isNotEmpty).toSet();
  final list = set.toList()..sort();
  return list;
}

/// Barre de filtres pays (départ / arrivée) — filtrage **client**, données déjà
/// chargées. « Tous » = pas de filtre.
class _CountryFilterBar extends StatelessWidget {
  const _CountryFilterBar({
    required this.departures,
    required this.arrivals,
    required this.departure,
    required this.arrival,
    required this.onDeparture,
    required this.onArrival,
  });

  final List<String> departures;
  final List<String> arrivals;
  final String? departure;
  final String? arrival;
  final ValueChanged<String?> onDeparture;
  final ValueChanged<String?> onArrival;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
      child: Row(
        children: [
          Expanded(
            child: _Dropdown(
              label: s.tr('Départ', 'From'),
              value: departure,
              options: departures,
              allLabel: s.tr('Tous', 'All'),
              onChanged: onDeparture,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: _Dropdown(
              label: s.tr('Arrivée', 'To'),
              value: arrival,
              options: arrivals,
              allLabel: s.tr('Tous', 'All'),
              onChanged: onArrival,
            ),
          ),
        ],
      ),
    );
  }
}

class _Dropdown extends StatelessWidget {
  const _Dropdown({
    required this.label,
    required this.value,
    required this.options,
    required this.allLabel,
    required this.onChanged,
  });

  final String label;
  final String? value;
  final List<String> options;
  final String allLabel;
  final ValueChanged<String?> onChanged;

  @override
  Widget build(BuildContext context) {
    return DropdownButtonFormField<String?>(
      initialValue: value,
      isExpanded: true,
      decoration: InputDecoration(labelText: label, isDense: true),
      items: [
        DropdownMenuItem<String?>(value: null, child: Text(allLabel)),
        ...options.map(
          (o) => DropdownMenuItem<String?>(value: o, child: Text(o)),
        ),
      ],
      onChanged: onChanged,
    );
  }
}

/// Action marketplace neutre : la réservation arrive en PHASE 69.
class _BookingSoonButton extends StatelessWidget {
  const _BookingSoonButton();

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return OutlinedButton.icon(
      onPressed: null, // réservation implémentée en PHASE 69
      style: OutlinedButton.styleFrom(
        foregroundColor: ColiGoTheme.textMuted,
        minimumSize: const Size(0, 40),
      ),
      icon: const Icon(LucideIcons.clock, size: 16),
      label: Text(s.bookingSoon),
    );
  }
}
