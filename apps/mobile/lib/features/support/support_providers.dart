import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/providers.dart';
import 'support_models.dart';

/// Détail d'un ticket support + fil (`GET /support-tickets/:id`).
///
/// Défini côté feature (comme `notification_providers`) pour éviter d'élargir
/// `app/providers.dart`. Invalidé après une réponse pour rafraîchir le fil.
final supportTicketProvider =
    FutureProvider.autoDispose.family<SupportTicketDetail, String>((ref, id) {
  return ref.watch(supportServiceProvider).getTicket(id);
});
