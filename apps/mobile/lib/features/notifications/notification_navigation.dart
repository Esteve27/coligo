import '../../shared/models/notification_item.dart';

/// Détermine la **route mobile** vers laquelle ouvrir une notification, selon son
/// `type` et son `data` — **null-safe** et **uniquement vers des routes qui
/// existent** (`/bookings/:id`, `/messages/:bookingId`, `/kyc`, `/wallet`,
/// `/support`). Renvoie `null` si aucune cible sûre (l'app reste sur la liste).
///
/// Rappels du backend :
/// - `kyc` → dossier KYC ;
/// - `payout` → gains/portefeuille ;
/// - `booking` / `payment` / `dispute` / `review` → réservation (`data.bookingId`) ;
/// - `system` + `messageId` + `bookingId` → conversation ;
/// - `system` + `ticketId` → support.
String? notificationRoute(NotificationItem item) {
  final bookingId = item.ref('bookingId');
  final ticketId = item.ref('ticketId');
  final messageId = item.ref('messageId');

  switch (item.type) {
    case 'kyc':
      return '/kyc';
    case 'payout':
      return '/wallet';
    case 'booking':
    case 'payment':
    case 'dispute':
    case 'review':
      return bookingId != null ? '/bookings/$bookingId' : null;
    case 'system':
      if (messageId != null && bookingId != null) {
        return '/messages/$bookingId';
      }
      if (ticketId != null) return '/support';
      if (bookingId != null) return '/bookings/$bookingId';
      return null;
    default:
      return bookingId != null ? '/bookings/$bookingId' : null;
  }
}
