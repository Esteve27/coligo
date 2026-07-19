import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/config/app_config.dart';
import '../core/network/api_client.dart';
import '../core/storage/secure_storage.dart';
import '../features/auth/auth_service.dart';
import '../features/auth/session_controller.dart';
import '../features/parcels/parcel_service.dart';
import '../features/trips/trip_service.dart';
import '../shared/models/parcel.dart';
import '../shared/models/trip.dart';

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

/// Mes trajets : liste globale filtrée sur le voyageur courant.
final myTripsProvider = FutureProvider.autoDispose<List<Trip>>((ref) async {
  final userId = ref.watch(sessionProvider).user?.id;
  final all = await ref.watch(tripServiceProvider).list();
  if (userId == null) return const [];
  return all.where((t) => t.travelerId == userId).toList();
});

/// Marketplace voyageurs : tous les trajets **des autres** comptes.
final marketplaceTripsProvider =
    FutureProvider.autoDispose<List<Trip>>((ref) async {
  final userId = ref.watch(sessionProvider).user?.id;
  final all = await ref.watch(tripServiceProvider).list();
  return all.where((t) => t.travelerId != userId).toList();
});

/// Marketplace expéditeurs : tous les colis **des autres** comptes.
final marketplaceParcelsProvider =
    FutureProvider.autoDispose<List<Parcel>>((ref) async {
  final userId = ref.watch(sessionProvider).user?.id;
  final all = await ref.watch(parcelServiceProvider).list();
  return all.where((p) => p.senderId != userId).toList();
});
