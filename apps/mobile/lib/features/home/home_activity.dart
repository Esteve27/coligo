import '../../shared/models/booking.dart';
import '../../shared/models/parcel.dart';
import '../../shared/models/trip.dart';

/// Nature de l'activité mise en avant sur l'accueil (PHASE 91-C).
///
/// L'ordre de déclaration reflète la **priorité** décroissante : un paiement en
/// attente prime sur un colis en transit, qui prime sur une réservation active,
/// etc.
enum HomeActivityKind {
  /// Réservation dont le paiement est en attente / à relancer.
  payment,

  /// Colis en cours d'acheminement.
  inTransit,

  /// Réservation active sans urgence particulière.
  activeBooking,

  /// Colis publié en attente d'un voyageur.
  publishedParcel,

  /// Trajet publié encore à venir.
  upcomingTrip,
}

/// Activité prioritaire de l'accueil — **modèle pur**, sans widget ni réseau.
///
/// [HomeActivity.resolve] dérive l'activité la plus utile à partir des données
/// **déjà chargées** (réservations, colis, trajets). Aucune règle métier n'est
/// inventée : on ne fait que **prioriser** des statuts backend réels pour
/// répondre à « que se passe-t-il pour moi maintenant ? ». La mise en forme
/// (libellés, CTA, tonalité) reste à la charge de la couche UI.
class HomeActivity {
  const HomeActivity._(
    this.kind, {
    this.booking,
    this.parcel,
    this.trip,
    this.activeBookingCount = 0,
  });

  final HomeActivityKind kind;
  final Booking? booking;
  final Parcel? parcel;
  final Trip? trip;

  /// Nombre total de réservations actives (pour proposer « Voir toutes mes
  /// réservations » lorsqu'il y en a plusieurs).
  final int activeBookingCount;

  /// Réservations terminées : plus aucune action attendue côté accueil.
  static const _terminalBooking = {'delivered', 'completed', 'cancelled'};

  /// Paiement bloquant / à relancer (le détail réservation porte l'action).
  static const _paymentDue = {'unpaid', 'requires_action', 'failed'};

  /// Colis effectivement en mouvement.
  static const _inTransit = {'picked_up', 'in_transit', 'in_progress'};

  /// Trajets qui ne sont plus proposables / actifs.
  static const _terminalTrip = {'completed', 'cancelled', 'expired'};

  /// Résout l'activité prioritaire ou `null` si rien de pertinent.
  ///
  /// [now] est injectable pour les tests (par défaut : instant courant).
  static HomeActivity? resolve({
    required List<Booking> bookings,
    required List<Parcel> parcels,
    required List<Trip> trips,
    DateTime? now,
  }) {
    final active = bookings
        .where((b) => !_terminalBooking.contains(b.status))
        .toList()
      ..sort((a, b) => _recentDesc(a.createdAt, b.createdAt));

    if (active.isNotEmpty) {
      final payment = _firstWhere(
          active, (b) => _paymentDue.contains(b.paymentStatus));
      if (payment != null) {
        return HomeActivity._(HomeActivityKind.payment,
            booking: payment, activeBookingCount: active.length);
      }
      final transit =
          _firstWhere(active, (b) => _inTransit.contains(b.status));
      if (transit != null) {
        return HomeActivity._(HomeActivityKind.inTransit,
            booking: transit, activeBookingCount: active.length);
      }
      return HomeActivity._(HomeActivityKind.activeBooking,
          booking: active.first, activeBookingCount: active.length);
    }

    final published = parcels.where((p) => p.status == 'published').toList()
      ..sort((a, b) => _recentDesc(a.createdAt, b.createdAt));
    if (published.isNotEmpty) {
      return HomeActivity._(HomeActivityKind.publishedParcel,
          parcel: published.first);
    }

    final today = _dateOnly(now ?? DateTime.now());
    final upcoming = trips.where((t) {
      final d = t.departureDate;
      return d != null &&
          !_dateOnly(d).isBefore(today) &&
          !_terminalTrip.contains(t.status);
    }).toList()
      ..sort((a, b) => a.departureDate!.compareTo(b.departureDate!));
    if (upcoming.isNotEmpty) {
      return HomeActivity._(HomeActivityKind.upcomingTrip, trip: upcoming.first);
    }

    return null;
  }

  static T? _firstWhere<T>(List<T> list, bool Function(T) test) {
    for (final e in list) {
      if (test(e)) return e;
    }
    return null;
  }

  /// Tri antéchronologique tolérant aux dates nulles (nulles reléguées en fin).
  static int _recentDesc(DateTime? a, DateTime? b) {
    if (a == null && b == null) return 0;
    if (a == null) return 1;
    if (b == null) return -1;
    return b.compareTo(a);
  }

  static DateTime _dateOnly(DateTime d) => DateTime(d.year, d.month, d.day);
}
