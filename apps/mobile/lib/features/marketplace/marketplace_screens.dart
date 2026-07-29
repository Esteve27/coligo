import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:go_router/go_router.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../core/network/api_exception.dart';
import '../../shared/design_system/colitrip_design_system.dart';
import '../../shared/format/formatters.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/models/parcel.dart';
import '../../shared/models/trip.dart';
import '../../shared/ui/coligo_ui.dart';
import '../../shared/widgets/state_views.dart';
import '../parcels/widgets/parcel_card.dart';
import '../trips/widgets/trip_card.dart';

/// Trouver des voyageurs (trajets publiés par les autres membres).
/// Réf. web `/travelers`. Réservation possible : l'expéditeur choisit l'un de
/// ses colis publiés pour ce trajet (`POST /bookings`). **Aucun paiement ici.**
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
      body: Column(children: [
        ColigoPremiumHeader(
          kind: ColigoHeaderKind.marketplace,
          title: s.findTravelers,
          subtitle: s.tr('Trajets disponibles pour transporter votre colis.',
              'Available trips to carry your parcel.'),
        ),
        Expanded(
          child: RefreshIndicator(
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
                            hint: s.tr(
                                'Ajustez les filtres pays, ou publiez un colis pour qu’un voyageur vous trouve.',
                                'Adjust the country filters, or publish a parcel so a traveler can find you.'),
                          ),
                        )
                      : ListView.builder(
                          padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                          itemCount: filtered.length,
                          itemBuilder: (_, i) => TripCard(
                            trip: filtered[i],
                            showTraveler: true,
                            onTap: () => context.push(
                              '/trips/${filtered[i].id}',
                              extra: filtered[i],
                            ),
                            trailing: _BookButton(
                              onPressed: () => _bookTrip(filtered[i]),
                            ),
                          ),
                        ),
                ),
              ],
            );
          },
            ),
          ),
        ),
      ]),
    );
  }

  /// Réserve un trajet : l'utilisateur (expéditeur) choisit l'un de ses colis
  /// **publiés**, puis `POST /bookings { parcelId, tripId }`. Aucun paiement.
  Future<void> _bookTrip(Trip trip) async {
    final s = AppStrings.of(context);
    final parcels = await ref.read(myPublishedParcelsProvider.future);
    if (!mounted) return;

    if (parcels.isEmpty) {
      _snack(s.noPublishedParcels);
      return;
    }

    final selected = await showModalBottomSheet<Parcel>(
      context: context,
      showDragHandle: true,
      builder: (_) => _ParcelPickerSheet(parcels: parcels),
    );
    if (selected == null || !mounted) return;

    try {
      await ref
          .read(bookingServiceProvider)
          .create(parcelId: selected.id, tripId: trip.id);
      // Effets de bord backend : capacité du trajet ↓, colis → booked.
      ref.invalidate(myBookingsProvider);
      ref.invalidate(marketplaceTripsProvider);
      ref.invalidate(myParcelsProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(
          content: Text(s.bookingCreated),
          backgroundColor: ColiGoTheme.success,
          action: SnackBarAction(
            label: s.viewMyBookings,
            textColor: Colors.white,
            onPressed: () => context.push('/bookings'),
          ),
        ));
    } on ApiException catch (e) {
      _snack(e.message);
    } catch (_) {
      _snack(s.tr('Une erreur est survenue.', 'Something went wrong.'));
    }
  }

  void _snack(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(message)));
  }
}

/// Feuille de sélection d'un colis publié pour réserver un trajet.
class _ParcelPickerSheet extends StatelessWidget {
  const _ParcelPickerSheet({required this.parcels});

  final List<Parcel> parcels;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return SafeArea(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 4, 20, 12),
            child: Text(
              s.chooseParcel,
              style: const TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w800,
                color: ColiGoTheme.textStrong,
              ),
            ),
          ),
          Flexible(
            child: ListView.separated(
              shrinkWrap: true,
              itemCount: parcels.length,
              separatorBuilder: (_, __) =>
                  const Divider(height: 1, color: ColiGoTheme.border),
              itemBuilder: (_, i) {
                final p = parcels[i];
                return ListTile(
                  leading: const Icon(LucideIcons.package,
                      color: ColiGoTheme.primary),
                  title: Text(
                    p.title?.isNotEmpty == true ? p.title! : s.navParcels,
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                  subtitle: Text(
                    '${Fmt.weightKg(p.weightKg)} · '
                    '${Fmt.route(p.departureCity, p.departureCountry, p.arrivalCity, p.arrivalCountry)}',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  onTap: () => Navigator.of(context).pop(p),
                );
              },
            ),
          ),
          const SizedBox(height: 8),
        ],
      ),
    );
  }
}

/// Trouver des expéditeurs (colis publiés par les autres membres).
/// Réf. web `/senders`. **Pas de réservation ici** : côté backend, seule
/// l'expéditeur du colis peut créer la réservation (voyageur → action neutre).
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
      backgroundColor: ColiTripColors.appBackground,
      body: SafeArea(
        bottom: false,
        child: Column(children: [
          ColiTripScreenHeader(
            title: s.findSenders,
            subtitle: s.sendersSubtitle,
          ),
          Expanded(
            child: parcels.when(
              loading: () => const _MarketplaceParcelSkeleton(),
              error: (_, __) => ColiTripErrorState(
                title: s.loadError,
                onRetry: () => ref.invalidate(marketplaceParcelsProvider),
                retryLabel: s.retry,
              ),
              data: (all) {
                // Filtrage **client** inchangé (données déjà chargées ;
                // aucun appel réseau supplémentaire).
                final filtered = all
                    .where((p) => _matches(p.departureCountry, _departure))
                    .where((p) => _matches(p.arrivalCountry, _arrival))
                    .toList();
                return Column(
                  children: [
                    _MarketplaceCountryFilter(
                      departures: _distinct(all.map((p) => p.departureCountry)),
                      arrivals: _distinct(all.map((p) => p.arrivalCountry)),
                      departure: _departure,
                      arrival: _arrival,
                      onDeparture: (v) => setState(() => _departure = v),
                      onArrival: (v) => setState(() => _arrival = v),
                    ),
                    Expanded(
                      child: RefreshIndicator(
                        onRefresh: () =>
                            ref.refresh(marketplaceParcelsProvider.future),
                        child: filtered.isEmpty
                            ? ListView(
                                children: [
                                  SizedBox(
                                    height:
                                        MediaQuery.sizeOf(context).height * 0.5,
                                    child: ColiTripEmptyState(
                                      icon: LucideIcons.package,
                                      title: s.noSendersTitle,
                                      message: s.noSendersSubtitle,
                                    ),
                                  ),
                                ],
                              )
                            : ListView(
                                padding: const EdgeInsets.fromLTRB(
                                  ColiTripSpacing.screenHMargin,
                                  ColiTripSpacing.s8,
                                  ColiTripSpacing.screenHMargin,
                                  ColiTripSpacing.s24,
                                ),
                                children: [
                                  // Côté voyageur : la réservation est initiée
                                  // par l'expéditeur (comportement inchangé).
                                  ColiTripBanner.info(
                                      s.bookingUnavailableForTraveler),
                                  const SizedBox(height: ColiTripSpacing.s16),
                                  ...filtered.map((p) => ParcelCard(
                                        parcel: p,
                                        onTap: () => context.push(
                                          '/parcels/${p.id}',
                                          extra: p,
                                        ),
                                      )),
                                ],
                              ),
                      ),
                    ),
                  ],
                );
              },
            ),
          ),
        ]),
      ),
    );
  }
}

/// Filtre pays « Ligne claire » (marketplace colis) — deux listes déroulantes
/// stylées par le thème global. Filtrage **client** ; « Tous » = sans filtre.
class _MarketplaceCountryFilter extends StatelessWidget {
  const _MarketplaceCountryFilter({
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
      padding: const EdgeInsets.fromLTRB(
        ColiTripSpacing.screenHMargin,
        ColiTripSpacing.s4,
        ColiTripSpacing.screenHMargin,
        ColiTripSpacing.s8,
      ),
      child: Row(
        children: [
          Expanded(
            child: _Dropdown(
              label: s.filterFrom,
              value: departure,
              options: departures,
              allLabel: s.filterAll,
              onChanged: onDeparture,
            ),
          ),
          const SizedBox(width: ColiTripSpacing.s12),
          Expanded(
            child: _Dropdown(
              label: s.filterTo,
              value: arrival,
              options: arrivals,
              allLabel: s.filterAll,
              onChanged: onArrival,
            ),
          ),
        ],
      ),
    );
  }
}

/// Squelette de la marketplace colis pendant le chargement.
class _MarketplaceParcelSkeleton extends StatelessWidget {
  const _MarketplaceParcelSkeleton();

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
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 6),
      child: Container(
        padding: const EdgeInsets.fromLTRB(14, 12, 14, 14),
        decoration: BoxDecoration(
          color: ColiGoTheme.surface,
          borderRadius: BorderRadius.circular(ColiGoTheme.radiusCard),
          border: Border.all(color: ColiGoTheme.border),
          boxShadow: ColiGoTheme.cardShadow,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(LucideIcons.slidersHorizontal,
                    size: 15, color: ColiGoTheme.primary),
                const SizedBox(width: 7),
                Text(
                  s.tr('Filtrer par pays', 'Filter by country'),
                  style: const TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w800,
                    color: ColiGoTheme.textStrong,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            Row(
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
                const SizedBox(width: 10),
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
          ],
        ),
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

/// Bouton « Réserver » (marketplace voyageurs) — ouvre le choix d'un colis.
class _BookButton extends StatelessWidget {
  const _BookButton({required this.onPressed});

  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return FilledButton.icon(
      onPressed: onPressed,
      style: FilledButton.styleFrom(minimumSize: const Size(0, 40)),
      icon: const Icon(LucideIcons.calendarPlus, size: 16),
      label: Text(s.book),
    );
  }
}
