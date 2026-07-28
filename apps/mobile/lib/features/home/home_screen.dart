import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../app/shell_controller.dart';
import '../../shared/design_system/colitrip_design_system.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/models/booking.dart';
import '../../shared/models/parcel.dart';
import '../../shared/models/trip.dart';
import '../messages/message_providers.dart';
import '../notifications/notification_providers.dart';
import 'home_activity.dart';

part 'home_sections.dart';

/// Accueil ColiTrip — **centre de contrôle personnel** (PHASE 91-C).
///
/// Refonte « Ligne claire » complète : plus aucun dégradé permanent, glass ni
/// illustration `CustomPainter`. La page répond à trois questions, du haut vers
/// le bas : *que se passe-t-il pour moi ?* (en-tête + activité en cours),
/// *quelle est l'action la plus utile ?* (action « Publier » dominante), *où
/// aller ensuite ?* (accès rapides + découverte). Une **seule intention
/// dominante** à la fois : l'unique bouton primaire est le CTA de l'activité
/// s'il y en a une, sinon « Publier ».
///
/// L'accueil s'adapte aux **données réelles** : il n'affiche pas tous les blocs
/// systématiquement (activité, KYC et starter state sont conditionnels).
///
/// Réseau : `myParcels`/`myTrips`/`messagesUnread` sont déjà chargés par les
/// autres onglets (montés en permanence dans l'`IndexedStack` du shell) ; seuls
/// `myBookings` et `kycStatus` ajoutent un appel, tous deux rafraîchis par le
/// pull-to-refresh. Une défaillance d'une source **dégrade partiellement**
/// (section locale) sans masquer tout l'écran.
class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final user = ref.watch(sessionProvider).user;

    final bookings = ref.watch(myBookingsProvider);
    final parcels = ref.watch(myParcelsProvider);
    final trips = ref.watch(myTripsProvider);
    final kyc = ref.watch(kycStatusProvider);

    return Scaffold(
      backgroundColor: ColiTripColors.appBackground,
      body: SafeArea(
        bottom: false,
        child: RefreshIndicator(
          onRefresh: () => _refresh(ref),
          child: ListView(
            padding: const EdgeInsets.fromLTRB(
              ColiTripSpacing.screenHMargin,
              ColiTripSpacing.s8,
              ColiTripSpacing.screenHMargin,
              ColiTripSpacing.s32,
            ),
            children: [
              _HomeHeader(user: user),
              const SizedBox(height: ColiTripSpacing.s24),
              ..._buildBody(context, ref, s, user, bookings, parcels, trips, kyc),
            ],
          ),
        ),
      ),
    );
  }

  /// Assemble le corps selon l'état réel des données (voir doc de classe).
  List<Widget> _buildBody(
    BuildContext context,
    WidgetRef ref,
    AppStrings s,
    dynamic user,
    AsyncValue<List<Booking>> bookings,
    AsyncValue<List<Parcel>> parcels,
    AsyncValue<List<Trip>> trips,
    AsyncValue<dynamic> kyc,
  ) {
    // Résolution de l'activité à partir des sources **déjà disponibles**
    // (les sources encore en chargement / en erreur comptent pour vides).
    final activity = HomeActivity.resolve(
      bookings: bookings.valueOrNull ?? const [],
      parcels: parcels.valueOrNull ?? const [],
      trips: trips.valueOrNull ?? const [],
    );

    // Le « cœur » de l'activité est la liste des réservations : tant qu'elle
    // charge pour la première fois et que rien n'est résolu, on montre un
    // squelette plutôt que de faire clignoter le starter state.
    final coreLoading = bookings.isLoading && !bookings.hasValue;
    final allLoaded = bookings.hasValue && parcels.hasValue && trips.hasValue;
    final isEmptyStart = allLoaded &&
        bookings.value!.isEmpty &&
        parcels.value!.isEmpty &&
        trips.value!.isEmpty;
    final activityUnavailable = activity == null &&
        !coreLoading &&
        bookings.hasError &&
        !parcels.hasValue &&
        !trips.hasValue;

    final kycBanner = _kycBanner(context, s, user, kyc);

    // Starter state : hero unique (Publier + deux chemins), puis découverte.
    if (isEmptyStart && activity == null) {
      return [
        _StarterState(onPublish: () => _openPublishSheet(context, s)),
        const SizedBox(height: ColiTripSpacing.s32),
        const _DiscoverSection(),
        if (kycBanner != null) ...[
          const SizedBox(height: ColiTripSpacing.s32),
          kycBanner,
        ],
      ];
    }

    return [
      // B — activité en cours (squelette / carte / erreur locale / rien).
      if (coreLoading)
        const _ActivitySkeleton()
      else if (activity != null)
        _Reveal(child: _ActivityCard(activity: activity))
      else if (activityUnavailable)
        ColiTripBanner.warning(
          s.homeActivityError,
          title: s.homeActivityTitle,
        ),
      if (coreLoading || activity != null || activityUnavailable)
        const SizedBox(height: ColiTripSpacing.s24),

      // C — action principale (dominante si aucune activité ne l'est déjà).
      _PrimaryActionSection(
        dominant: activity == null,
        onPublish: () => _openPublishSheet(context, s),
      ),
      const SizedBox(height: ColiTripSpacing.s32),

      // D — accès secondaires.
      const _SecondaryActions(),
      const SizedBox(height: ColiTripSpacing.s32),

      // E — découverte (deux entrées légères, aucun appel réseau ajouté).
      const _DiscoverSection(),

      // F — confiance / KYC (uniquement si une action est requise).
      if (kycBanner != null) ...[
        const SizedBox(height: ColiTripSpacing.s32),
        kycBanner,
      ],
    ];
  }

  /// Bannière KYC contextuelle, ou `null` si l'identité est vérifiée / si le
  /// statut n'est pas encore disponible (dégradation silencieuse).
  Widget? _kycBanner(
    BuildContext context,
    AppStrings s,
    dynamic user,
    AsyncValue<dynamic> kyc,
  ) {
    final verifiedProfile = (user?.isKycVerified as bool?) ?? false;
    final status = kyc.valueOrNull?.status as String?;
    if (verifiedProfile || status == 'approved') return null;
    // Pas de bannière tant que le statut n'est pas connu (évite le clignotement
    // et n'affiche jamais une erreur backend brute).
    if (!kyc.hasValue) return null;
    return _HomeKycPrompt(status: status);
  }

  Future<void> _refresh(WidgetRef ref) async {
    // Rafraîchit uniquement les sources de l'accueil ; aucune boucle réseau.
    // Chaque échec est neutralisé (l'`AsyncValue` porte déjà l'erreur pour
    // l'affichage local) afin qu'une source défaillante ne casse pas le geste.
    Future<void> guard(Future<dynamic> f) async {
      try {
        await f;
      } catch (_) {
        // Ignoré : la dégradation partielle est gérée à l'affichage.
      }
    }

    await Future.wait([
      guard(ref.refresh(myBookingsProvider.future)),
      guard(ref.refresh(myParcelsProvider.future)),
      guard(ref.refresh(myTripsProvider.future)),
      guard(ref.refresh(kycStatusProvider.future)),
      guard(ref.refresh(notificationsUnreadCountProvider.future)),
    ]);
  }

  void _openPublishSheet(BuildContext context, AppStrings s) =>
      showPublishSheet(context, s);
}
