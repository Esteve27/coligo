import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/providers.dart';

/// Compteur de notifications **non lues** (`GET /notifications/me/unread-count`).
///
/// Défini côté feature (le fichier `app/providers.dart` importe déjà le service ;
/// on évite tout cycle en n'important pas ce provider depuis là). Invalidé après
/// « marquer lu » / « tout marquer lu » / pull-to-refresh pour tenir le badge à jour.
final notificationsUnreadCountProvider =
    FutureProvider.autoDispose<int>((ref) async {
  return ref.watch(notificationServiceProvider).getUnreadCount();
});
