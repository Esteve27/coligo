import '../design_system/foundations/colitrip_tone.dart';

/// Tonalité « Ligne claire » d'un statut backend (colis / trajet / réservation
/// / paiement). Mapping de **présentation uniquement** — les tokens restent
/// neutres, la logique de correspondance vit ici (PHASE 91-D).
///
/// Reproduit fidèlement le mapping historique (`ColigoStatusBadge._toneFor`) en
/// y ajoutant une règle « Ligne claire » : la **progression (cyan)** est
/// réservée aux mouvements réels (`in_transit` / `picked_up` / `in_progress`),
/// jamais aux statuts d'attente.
ColiTripTone statusTone(String? status) {
  switch (status) {
    case 'picked_up':
    case 'in_transit':
    case 'in_progress':
      return ColiTripTone.progress;
    case 'published':
    case 'delivered':
    case 'completed':
    case 'paid':
    case 'released':
    case 'approved':
    case 'resolved':
    case 'closed':
      return ColiTripTone.success;
    case 'cancelled':
    case 'disputed':
    case 'rejected':
    case 'failed':
      return ColiTripTone.danger;
    case 'pending':
    case 'under_review':
    case 'requires_action':
    case 'unpaid':
    case 'matched':
    case 'booked':
    case 'accepted':
      return ColiTripTone.warning;
    default:
      return ColiTripTone.brand;
  }
}
