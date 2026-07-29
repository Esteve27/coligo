import '../design_system/components/data_display/colitrip_route.dart'
    show ColiTripNodeState;
import '../models/booking.dart';

/// Présentation d'une réservation (PHASE 91-F) — helpers **purs**, testables.
///
/// ⚠️ **Présentation uniquement** : ces fonctions ne créent aucun statut,
/// n'effectuent aucune transition et n'autorisent aucune action. Elles ne font
/// que **refléter** l'état backend pour l'affichage (timeline, filtre, indice
/// d'action). Le backend reste seule source de vérité ; l'autorisation réelle
/// d'une action reste portée par `TrackingActions` / `_PayNowButton` (mêmes
/// conditions que le web).

/// Étape (jalon) du parcours nominal d'une réservation.
enum BookingMilestone { created, paid, pickedUp, inTransit, delivered }

/// Un jalon résolu : sa nature + son état visuel (`done` / `active` / `future`).
class BookingTimelineStep {
  const BookingTimelineStep(this.milestone, this.state);

  final BookingMilestone milestone;
  final ColiTripNodeState state;
}

/// Regroupement pour le filtre de liste.
enum BookingBucket { toDo, ongoing, done }

/// Ordre des statuts backend du flux nominal (hors annulation / litige).
const _statusOrder = {
  'pending': 0,
  'accepted': 1,
  'picked_up': 2,
  'in_transit': 3,
  'delivered': 4,
};

const _terminalStatuses = {'delivered', 'completed', 'cancelled'};
const _paidStatuses = {'paid', 'released'};

/// Vrai si la réservation est **bloquée** (annulée / en litige) : la timeline
/// nominale ne s'applique plus, on affiche un état dédié.
bool bookingIsBlocked(String? status) =>
    status == 'cancelled' || status == 'disputed';

/// Vrai si l'état est terminal pour le classement en liste.
bool bookingIsTerminal(String? status) => _terminalStatuses.contains(status);

/// Timeline nominale : un jalon `active` au plus (la prochaine étape attendue).
///
/// N'invente aucun jalon : chaque étape correspond à un statut backend réel
/// (création, paiement, remise, transit, livraison). Robuste aux statuts nuls.
List<BookingTimelineStep> bookingTimeline(String? status, String? paymentStatus) {
  final idx = _statusOrder[status] ?? 0;
  final paid = _paidStatuses.contains(paymentStatus);

  ColiTripNodeState resolve({required bool done, required bool active}) {
    if (done) return ColiTripNodeState.done;
    if (active) return ColiTripNodeState.active;
    return ColiTripNodeState.future;
  }

  return [
    const BookingTimelineStep(BookingMilestone.created, ColiTripNodeState.done),
    BookingTimelineStep(
      BookingMilestone.paid,
      resolve(done: paid, active: idx >= 1 && !paid),
    ),
    BookingTimelineStep(
      BookingMilestone.pickedUp,
      resolve(done: idx >= 2, active: idx == 1 && paid),
    ),
    BookingTimelineStep(
      BookingMilestone.inTransit,
      resolve(done: idx >= 3, active: idx == 2),
    ),
    BookingTimelineStep(
      BookingMilestone.delivered,
      resolve(done: idx >= 4, active: idx == 3),
    ),
  ];
}

/// Vrai si la réservation attend une action **de cet utilisateur** — miroir
/// strict des conditions réelles (paiement expéditeur ; remise/transit/livraison
/// voyageur si payé). Sert d'indice d'affichage ; le backend valide l'action.
bool bookingNeedsMyAction(Booking b, String? myId) {
  if (myId == null) return false;
  final status = b.status ?? 'pending';
  final paid = (b.paymentStatus ?? 'pending') == 'paid';
  final isSender = b.senderId == myId;
  final isTraveler = b.travelerId == myId;

  final payable = isSender &&
      status == 'accepted' &&
      (b.paymentStatus == null ||
          b.paymentStatus == 'unpaid' ||
          b.paymentStatus == 'pending');
  if (payable) return true;

  if (isTraveler && paid) {
    return status == 'accepted' ||
        status == 'picked_up' ||
        status == 'in_transit';
  }
  return false;
}

/// Classe une réservation pour le filtre (À traiter / En cours / Terminées).
BookingBucket bookingBucket(Booking b, String? myId) {
  if (bookingIsTerminal(b.status)) return BookingBucket.done;
  if (bookingNeedsMyAction(b, myId)) return BookingBucket.toDo;
  return BookingBucket.ongoing;
}
