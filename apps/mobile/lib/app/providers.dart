import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/config/app_config.dart';
import '../core/network/api_client.dart';
import '../core/storage/secure_storage.dart';
import '../features/auth/auth_service.dart';
import '../features/auth/session_controller.dart';
import '../features/bookings/booking_service.dart';
import '../features/kyc/kyc_service.dart';
import '../features/messages/message_service.dart';
import '../features/notifications/notification_service.dart';
import '../features/parcels/parcel_service.dart';
import '../features/support/support_service.dart';
import '../features/trips/trip_service.dart';
import '../features/wallet/wallet_service.dart';
import '../shared/models/booking.dart';
import '../shared/models/conversation.dart';
import '../shared/models/kyc_status.dart';
import '../shared/models/message.dart';
import '../shared/models/notification_item.dart';
import '../shared/models/parcel.dart';
import '../shared/models/support_ticket.dart';
import '../shared/models/trip.dart';
import '../shared/models/wallet.dart';

/// Configuration résolue (base URL, environnement).
final appConfigProvider = Provider<AppConfig>((ref) => AppConfig.resolve());

/// Stockage sécurisé (Keychain / Keystore).
final secureStorageProvider = Provider<SecureStorage>((ref) => SecureStorage());

/// Client HTTP partagé.
final apiClientProvider = Provider<ApiClient>((ref) {
  return ApiClient(
    config: ref.watch(appConfigProvider),
    storage: ref.watch(secureStorageProvider),
  );
});

/// Service d'authentification (login/register/me/logout).
final authServiceProvider = Provider<AuthService>((ref) {
  return AuthService(
    client: ref.watch(apiClientProvider),
    storage: ref.watch(secureStorageProvider),
  );
});

/// État de session (restauration au démarrage, login, logout).
final sessionProvider =
    StateNotifierProvider<SessionController, SessionState>((ref) {
  return SessionController(ref.watch(authServiceProvider));
});

/// Langue de l'app (FR par défaut). Peut être changée depuis Compte.
final localeProvider = StateProvider<Locale>((ref) => const Locale('fr'));

/// Services colis / trajets (appels API réels).
final parcelServiceProvider =
    Provider<ParcelService>((ref) => ParcelService(ref.watch(apiClientProvider)));

final tripServiceProvider =
    Provider<TripService>((ref) => TripService(ref.watch(apiClientProvider)));

/// Mes colis : liste globale filtrée sur le propriétaire courant (pas
/// d'endpoint scopé côté backend). `AsyncValue` fournit loading/error/data ;
/// une liste vide = empty state.
final myParcelsProvider = FutureProvider.autoDispose<List<Parcel>>((ref) async {
  final userId = ref.watch(sessionProvider).user?.id;
  final all = await ref.watch(parcelServiceProvider).list();
  if (userId == null) return const [];
  return all.where((p) => p.senderId == userId).toList();
});

/// Mes trajets : endpoint dédié `/trips/mine` (tous les trajets du compte,
/// réservés/terminés/expirés inclus — contrairement à la marketplace).
final myTripsProvider = FutureProvider.autoDispose<List<Trip>>((ref) async {
  final userId = ref.watch(sessionProvider).user?.id;
  if (userId == null) return const [];
  final mine = await ref.watch(tripServiceProvider).listMine();
  return mine.where((t) => t.travelerId == userId).toList();
});

/// Marketplace voyageurs : tous les trajets **des autres** comptes.
final marketplaceTripsProvider =
    FutureProvider.autoDispose<List<Trip>>((ref) async {
  final userId = ref.watch(sessionProvider).user?.id;
  final all = await ref.watch(tripServiceProvider).list();
  return all.where((t) => t.travelerId != userId).toList();
});

/// Marketplace expéditeurs : colis **publiés** des **autres** comptes.
///
/// `GET /parcels` n'est pas filtré côté backend : on écarte donc ici les colis
/// non proposables au voyageur (réservés, livrés, annulés, en litige). Sans ce
/// filtre, un colis déjà réservé apparaîtrait comme « compatible » (rule 8/16).
final marketplaceParcelsProvider =
    FutureProvider.autoDispose<List<Parcel>>((ref) async {
  final userId = ref.watch(sessionProvider).user?.id;
  final all = await ref.watch(parcelServiceProvider).list();
  return all
      .where((p) => p.senderId != userId && p.status == 'published')
      .toList();
});

/// Services réservations / messagerie (appels API réels).
final bookingServiceProvider =
    Provider<BookingService>((ref) => BookingService(ref.watch(apiClientProvider)));

final messageServiceProvider =
    Provider<MessageService>((ref) => MessageService(ref.watch(apiClientProvider)));

/// Mes réservations (`GET /bookings`, déjà scopé au compte côté backend).
final myBookingsProvider =
    FutureProvider.autoDispose<List<Booking>>((ref) async {
  return ref.watch(bookingServiceProvider).list();
});

/// Détail d'une réservation (`GET /bookings/:id`).
final bookingDetailProvider =
    FutureProvider.autoDispose.family<Booking, String>((ref, id) async {
  return ref.watch(bookingServiceProvider).getOne(id);
});

/// Mes conversations (`GET /messaging/conversations`).
final conversationsProvider =
    FutureProvider.autoDispose<List<Conversation>>((ref) async {
  return ref.watch(messageServiceProvider).conversations();
});

/// Messages d'une réservation (`GET /messaging/bookings/:id/messages`).
final conversationMessagesProvider =
    FutureProvider.autoDispose.family<List<Message>, String>((ref, bookingId) async {
  return ref.watch(messageServiceProvider).messages(bookingId);
});

/// Colis **publiés** m'appartenant (candidats à une réservation depuis la
/// marketplace voyageurs). Dérivé de [myParcelsProvider].
final myPublishedParcelsProvider =
    FutureProvider.autoDispose<List<Parcel>>((ref) async {
  final mine = await ref.watch(myParcelsProvider.future);
  return mine.where((p) => p.status == 'published').toList();
});

/// Services secondaires MVP (wallet / notifications / KYC / support).
final walletServiceProvider =
    Provider<WalletService>((ref) => WalletService(ref.watch(apiClientProvider)));

final notificationServiceProvider = Provider<NotificationService>(
    (ref) => NotificationService(ref.watch(apiClientProvider)));

final kycServiceProvider =
    Provider<KycService>((ref) => KycService(ref.watch(apiClientProvider)));

final supportServiceProvider = Provider<SupportService>(
    (ref) => SupportService(ref.watch(apiClientProvider)));

/// Portefeuille voyageur (`GET /payments/me/wallet`, lecture seule).
final walletProvider =
    FutureProvider.autoDispose<Wallet>((ref) async {
  return ref.watch(walletServiceProvider).getWallet();
});

/// Mes notifications (`GET /notifications/me`).
final notificationsProvider =
    FutureProvider.autoDispose<List<NotificationItem>>((ref) async {
  return ref.watch(notificationServiceProvider).list();
});

/// Statut KYC courant (`GET /kyc/me`).
final kycStatusProvider =
    FutureProvider.autoDispose<KycStatusModel>((ref) async {
  return ref.watch(kycServiceProvider).getStatus();
});

/// Mes tickets de support (`GET /support-tickets/me`).
final myTicketsProvider =
    FutureProvider.autoDispose<List<SupportTicket>>((ref) async {
  return ref.watch(supportServiceProvider).myTickets();
});
