import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/providers.dart';

/// Total des messages **non lus**, pour le badge de l'onglet Messages du shell.
///
/// **Dérivé** de [conversationsProvider] : aucune requête réseau supplémentaire
/// n'est émise depuis le shell — la liste des conversations est déjà chargée par
/// `MessagesScreen` (monté en permanence dans l'`IndexedStack`). Renvoie 0 tant
/// que la liste n'est pas disponible (chargement / erreur).
final messagesUnreadCountProvider = Provider.autoDispose<int>((ref) {
  return ref.watch(conversationsProvider).maybeWhen(
        data: (conversations) =>
            conversations.fold<int>(0, (sum, c) => sum + c.unreadCount),
        orElse: () => 0,
      );
});
