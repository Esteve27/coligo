import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../shared/design_system/colitrip_design_system.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/models/parcel.dart';
import 'widgets/parcel_card.dart';

/// Filtre de la liste « Mes colis ». Classification fiable à partir des statuts
/// backend réels : `_terminal` = colis aboutis, tout le reste = actif.
enum _ParcelFilter { all, active, done }

const _terminalStatuses = {'delivered', 'completed', 'cancelled'};

/// Mes colis (PHASE 91-D) — refonte « Ligne claire ». Compte unique.
/// Charge `GET /parcels` (filtré propriétaire côté client via
/// [myParcelsProvider]). En-tête sobre, filtres simples, skeleton, état vide
/// pédagogique, erreur locale, pull-to-refresh, CTA « Publier un colis »
/// accessible au pouce.
class ParcelsScreen extends ConsumerStatefulWidget {
  const ParcelsScreen({super.key});

  @override
  ConsumerState<ParcelsScreen> createState() => _ParcelsScreenState();
}

class _ParcelsScreenState extends ConsumerState<ParcelsScreen> {
  _ParcelFilter _filter = _ParcelFilter.all;

  bool _matches(Parcel p) {
    switch (_filter) {
      case _ParcelFilter.all:
        return true;
      case _ParcelFilter.active:
        return !_terminalStatuses.contains(p.status);
      case _ParcelFilter.done:
        return _terminalStatuses.contains(p.status);
    }
  }

  void _openCreate() => context.push('/parcels/new');

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final parcels = ref.watch(myParcelsProvider);
    final hasItems = parcels.valueOrNull?.isNotEmpty ?? false;

    return Scaffold(
      backgroundColor: ColiTripColors.appBackground,
      // CTA persistant au-dessus de la barre de navigation (pouce) ; l'état
      // vide porte déjà son propre CTA, on ne le duplique donc pas.
      bottomNavigationBar: hasItems ? _PublishBar(onTap: _openCreate) : null,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            ColiTripScreenHeader(
              title: s.navParcels,
              subtitle: s.parcelsSubtitle,
            ),
            Expanded(
              child: parcels.when(
                loading: () => const _ParcelListSkeleton(),
                error: (_, __) => ColiTripErrorState(
                  title: s.loadError,
                  onRetry: () => ref.invalidate(myParcelsProvider),
                  retryLabel: s.retry,
                ),
                data: (items) {
                  if (items.isEmpty) {
                    return RefreshIndicator(
                      onRefresh: () => ref.refresh(myParcelsProvider.future),
                      child: ListView(
                        children: [
                          SizedBox(
                            height: MediaQuery.sizeOf(context).height * 0.62,
                            child: _EmptyParcels(onPublish: _openCreate),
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
                          onRefresh: () =>
                              ref.refresh(myParcelsProvider.future),
                          child: filtered.isEmpty
                              ? ListView(
                                  children: [
                                    Padding(
                                      padding: const EdgeInsets.only(top: 80),
                                      child: Center(
                                        child: Text(
                                          s.parcelFilterEmpty,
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
                                  itemBuilder: (_, i) => ParcelCard(
                                    parcel: filtered[i],
                                    onTap: () => context.push(
                                      '/parcels/${filtered[i].id}',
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

/// Barre de filtres simple (Tous / Actifs / Terminés).
class _FilterBar extends StatelessWidget {
  const _FilterBar({required this.filter, required this.onChanged});

  final _ParcelFilter filter;
  final ValueChanged<_ParcelFilter> onChanged;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    Widget chip(String label, _ParcelFilter value) => Padding(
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
          chip(s.parcelFilterAll, _ParcelFilter.all),
          chip(s.parcelFilterActive, _ParcelFilter.active),
          chip(s.parcelFilterDone, _ParcelFilter.done),
        ],
      ),
    );
  }
}

/// CTA persistant « Publier un colis » (surface app, filet supérieur, SafeArea).
class _PublishBar extends StatelessWidget {
  const _PublishBar({required this.onTap});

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
            label: s.publishParcelCta,
            icon: LucideIcons.plus,
            onPressed: onTap,
          ),
        ),
      ),
    );
  }
}

/// État vide pédagogique : message, explication, CTA, ligne de trajet comme
/// signature graphique minimale (aucune grande illustration).
class _EmptyParcels extends StatelessWidget {
  const _EmptyParcels({required this.onPublish});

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
              s.noParcelsTitle,
              style: ColiTripTypography.sectionTitle,
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: ColiTripSpacing.s8),
            Text(
              s.noParcelsSubtitle,
              style: ColiTripTypography.bodyMedium,
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: ColiTripSpacing.s24),
            ColiTripPrimaryButton(
              label: s.publishFirstParcel,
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
class _ParcelListSkeleton extends StatelessWidget {
  const _ParcelListSkeleton();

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
