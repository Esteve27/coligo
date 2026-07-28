import type { Language } from './i18n';

/**
 * Source UNIQUE des libellés métier ColiTrip (FR/EN).
 *
 * Règle : le code (valeur d'enum backend) ne doit JAMAIS être affiché brut.
 * Toujours passer par une des fonctions `get…Label(value, language)`.
 *
 * - Les clés canoniques reprennent EXACTEMENT les valeurs des enums backend
 *   (`apps/backend/api/src/database/entities/*.entity.ts`).
 * - Des alias historiques (anciennes données FR/EN mélangées, notamment pour les
 *   catégories de colis stockées en texte libre) sont mappés vers le même label,
 *   afin qu'aucune donnée existante ne s'affiche brute.
 * - Toute valeur inconnue passe par `humanizeFallback` : lisible, mais jamais le
 *   code technique nu (`requires_action` → « Requires action » plutôt que tel quel).
 */

type LabelPair = { fr: string; en: string };
type LabelMap = Record<string, LabelPair>;

function normalizeKey(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase();
}

/** Fallback lisible pour une valeur non répertoriée : « in_transit » → « In transit ». */
function humanizeFallback(value: unknown, language: Language): string {
  const raw = String(value ?? '').trim();

  if (!raw) {
    return language === 'fr' ? 'Inconnu' : 'Unknown';
  }

  const spaced = raw.replace(/[_-]+/g, ' ').trim();

  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function resolveLabel(
  map: LabelMap,
  value: unknown,
  language: Language,
): string {
  const entry = map[normalizeKey(value)];

  if (entry) {
    return language === 'fr' ? entry.fr : entry.en;
  }

  return humanizeFallback(value, language);
}

/* ------------------------------------------------------------------ *
 * Catégories de colis
 * Backend : champ `category` en texte libre (pas d'enum) -> beaucoup de
 * variantes existantes. Clés canoniques + alias FR/EN historiques.
 * ------------------------------------------------------------------ */

/** Valeurs canoniques proposées à la création (value envoyée à l'API). */
export const PARCEL_CATEGORY_VALUES = [
  'documents',
  'clothing',
  'accessories',
  'personal_products',
  'small_electronics',
  'food',
  'other',
] as const;

const PARCEL_CATEGORY_LABELS: LabelMap = {
  documents: { fr: 'Documents', en: 'Documents' },
  clothing: { fr: 'Vêtements', en: 'Clothing' },
  clothes: { fr: 'Vêtements', en: 'Clothing' },
  'vêtements': { fr: 'Vêtements', en: 'Clothing' },
  vetements: { fr: 'Vêtements', en: 'Clothing' },
  electronics: { fr: 'Électronique', en: 'Electronics' },
  'électronique': { fr: 'Électronique', en: 'Electronics' },
  electronique: { fr: 'Électronique', en: 'Electronics' },
  small_electronics: { fr: 'Petit électronique', en: 'Small electronics' },
  'petit électronique': { fr: 'Petit électronique', en: 'Small electronics' },
  'petit electronique': { fr: 'Petit électronique', en: 'Small electronics' },
  accessories: { fr: 'Accessoires', en: 'Accessories' },
  accessoires: { fr: 'Accessoires', en: 'Accessories' },
  personal_products: { fr: 'Produits personnels', en: 'Personal products' },
  'produits personnels': { fr: 'Produits personnels', en: 'Personal products' },
  food: { fr: 'Alimentaire', en: 'Food' },
  aliments: { fr: 'Alimentaire', en: 'Food' },
  alimentaire: { fr: 'Alimentaire', en: 'Food' },
  medicine: { fr: 'Médicaments', en: 'Medicine' },
  'médicaments': { fr: 'Médicaments', en: 'Medicine' },
  medicaments: { fr: 'Médicaments', en: 'Medicine' },
  other: { fr: 'Autre', en: 'Other' },
  autre: { fr: 'Autre', en: 'Other' },
};

export function getParcelCategoryLabel(
  value: unknown,
  language: Language,
): string {
  return resolveLabel(PARCEL_CATEGORY_LABELS, value, language);
}

/** Options prêtes pour un `<select>` : value canonique + label localisé. */
export function getParcelCategoryOptions(
  language: Language,
): Array<{ value: string; label: string }> {
  return PARCEL_CATEGORY_VALUES.map((value) => ({
    value,
    label: getParcelCategoryLabel(value, language),
  }));
}

/* ------------------------------------------------------------------ *
 * Statuts colis (ParcelStatus)
 * ------------------------------------------------------------------ */

const PARCEL_STATUS_LABELS: LabelMap = {
  draft: { fr: 'Brouillon', en: 'Draft' },
  published: { fr: 'Publié', en: 'Published' },
  matched: { fr: 'Mis en relation', en: 'Matched' },
  booked: { fr: 'Réservé', en: 'Booked' },
  picked_up: { fr: 'Récupéré', en: 'Picked up' },
  in_transit: { fr: 'En transit', en: 'In transit' },
  delivered: { fr: 'Livré', en: 'Delivered' },
  cancelled: { fr: 'Annulé', en: 'Cancelled' },
  disputed: { fr: 'En litige', en: 'Disputed' },
};

export function getParcelStatusLabel(
  value: unknown,
  language: Language,
): string {
  return resolveLabel(PARCEL_STATUS_LABELS, value, language);
}

/* ------------------------------------------------------------------ *
 * Statuts trajets (TripStatus)
 * ------------------------------------------------------------------ */

const TRIP_STATUS_LABELS: LabelMap = {
  published: { fr: 'Publié', en: 'Published' },
  matched: { fr: 'Mis en relation', en: 'Matched' },
  booked: { fr: 'Réservé', en: 'Booked' },
  in_progress: { fr: 'En cours', en: 'In progress' },
  completed: { fr: 'Terminé', en: 'Completed' },
  cancelled: { fr: 'Annulé', en: 'Cancelled' },
};

export function getTripStatusLabel(value: unknown, language: Language): string {
  return resolveLabel(TRIP_STATUS_LABELS, value, language);
}

/* ------------------------------------------------------------------ *
 * Statuts réservations (BookingStatus)
 * ------------------------------------------------------------------ */

const BOOKING_STATUS_LABELS: LabelMap = {
  pending: { fr: 'En attente', en: 'Pending' },
  accepted: { fr: 'Acceptée', en: 'Accepted' },
  picked_up: { fr: 'Récupérée', en: 'Picked up' },
  in_transit: { fr: 'En transit', en: 'In transit' },
  delivered: { fr: 'Livrée', en: 'Delivered' },
  cancelled: { fr: 'Annulée', en: 'Cancelled' },
  disputed: { fr: 'En litige', en: 'Disputed' },
};

export function getBookingStatusLabel(
  value: unknown,
  language: Language,
): string {
  return resolveLabel(BOOKING_STATUS_LABELS, value, language);
}

/* ------------------------------------------------------------------ *
 * Statuts de paiement (BookingPaymentStatus + PaymentStatus)
 * ------------------------------------------------------------------ */

const PAYMENT_STATUS_LABELS: LabelMap = {
  unpaid: { fr: 'Non payé', en: 'Unpaid' },
  pending: { fr: 'En attente', en: 'Pending' },
  requires_action: { fr: 'Action requise', en: 'Action required' },
  paid: { fr: 'Payé', en: 'Paid' },
  released: { fr: 'Libéré', en: 'Released' },
  refunded: { fr: 'Remboursé', en: 'Refunded' },
  failed: { fr: 'Échoué', en: 'Failed' },
  cancelled: { fr: 'Annulé', en: 'Cancelled' },
};

export function getPaymentStatusLabel(
  value: unknown,
  language: Language,
): string {
  return resolveLabel(PAYMENT_STATUS_LABELS, value, language);
}

/* ------------------------------------------------------------------ *
 * Statuts de versement (PayoutStatus)
 * ------------------------------------------------------------------ */

const PAYOUT_STATUS_LABELS: LabelMap = {
  payable: { fr: 'À verser', en: 'Payable' },
  pending: { fr: 'En traitement', en: 'Processing' },
  paid: { fr: 'Versé', en: 'Paid' },
  failed: { fr: 'Échoué', en: 'Failed' },
  cancelled: { fr: 'Annulé', en: 'Cancelled' },
};

export function getPayoutStatusLabel(
  value: unknown,
  language: Language,
): string {
  return resolveLabel(PAYOUT_STATUS_LABELS, value, language);
}

/* ------------------------------------------------------------------ *
 * Statuts KYC (KycStatus)
 * ------------------------------------------------------------------ */

const KYC_STATUS_LABELS: LabelMap = {
  pending: { fr: 'En attente', en: 'Pending' },
  under_review: { fr: 'En cours d’examen', en: 'Under review' },
  approved: { fr: 'Approuvé', en: 'Approved' },
  rejected: { fr: 'Refusé', en: 'Rejected' },
};

export function getKycStatusLabel(value: unknown, language: Language): string {
  return resolveLabel(KYC_STATUS_LABELS, value, language);
}

/* ------------------------------------------------------------------ *
 * Litiges : statuts (DisputeStatus) + décisions (DisputeResolution)
 * ------------------------------------------------------------------ */

const DISPUTE_STATUS_LABELS: LabelMap = {
  open: { fr: 'Ouvert', en: 'Open' },
  under_review: { fr: 'En cours d’examen', en: 'Under review' },
  resolved: { fr: 'Résolu', en: 'Resolved' },
  rejected: { fr: 'Rejeté', en: 'Rejected' },
  cancelled: { fr: 'Annulé', en: 'Cancelled' },
};

export function getDisputeStatusLabel(
  value: unknown,
  language: Language,
): string {
  return resolveLabel(DISPUTE_STATUS_LABELS, value, language);
}

const DISPUTE_RESOLUTION_LABELS: LabelMap = {
  none: { fr: 'Aucune', en: 'None' },
  refund_sender: {
    fr: 'Remboursement de l’expéditeur',
    en: 'Refund the sender',
  },
  release_traveler_payment: {
    fr: 'Libération du paiement voyageur',
    en: 'Release traveler payment',
  },
  partial_refund: { fr: 'Remboursement partiel', en: 'Partial refund' },
  close_no_action: { fr: 'Clôture sans action', en: 'Close, no action' },
};

export function getDisputeResolutionLabel(
  value: unknown,
  language: Language,
): string {
  return resolveLabel(DISPUTE_RESOLUTION_LABELS, value, language);
}

/* ------------------------------------------------------------------ *
 * Support : priorités + statuts + catégories
 * ------------------------------------------------------------------ */

const SUPPORT_PRIORITY_LABELS: LabelMap = {
  low: { fr: 'Basse', en: 'Low' },
  normal: { fr: 'Normale', en: 'Normal' },
  high: { fr: 'Haute', en: 'High' },
  urgent: { fr: 'Urgente', en: 'Urgent' },
};

export function getSupportPriorityLabel(
  value: unknown,
  language: Language,
): string {
  return resolveLabel(SUPPORT_PRIORITY_LABELS, value, language);
}

const SUPPORT_STATUS_LABELS: LabelMap = {
  open: { fr: 'Ouvert', en: 'Open' },
  in_progress: { fr: 'En cours', en: 'In progress' },
  resolved: { fr: 'Résolu', en: 'Resolved' },
  closed: { fr: 'Fermé', en: 'Closed' },
};

export function getSupportStatusLabel(
  value: unknown,
  language: Language,
): string {
  return resolveLabel(SUPPORT_STATUS_LABELS, value, language);
}

const SUPPORT_CATEGORY_LABELS: LabelMap = {
  booking: { fr: 'Réservation', en: 'Booking' },
  payment: { fr: 'Paiement', en: 'Payment' },
  dispute: { fr: 'Litige', en: 'Dispute' },
  parcel: { fr: 'Colis', en: 'Parcel' },
  trip: { fr: 'Trajet', en: 'Trip' },
  account: { fr: 'Compte', en: 'Account' },
  technical: { fr: 'Technique', en: 'Technical' },
  other: { fr: 'Autre', en: 'Other' },
};

export function getSupportCategoryLabel(
  value: unknown,
  language: Language,
): string {
  return resolveLabel(SUPPORT_CATEGORY_LABELS, value, language);
}

/* ------------------------------------------------------------------ *
 * Notifications (NotificationType)
 * ------------------------------------------------------------------ */

const NOTIFICATION_TYPE_LABELS: LabelMap = {
  booking: { fr: 'Réservation', en: 'Booking' },
  payment: { fr: 'Paiement', en: 'Payment' },
  payout: { fr: 'Versement', en: 'Payout' },
  dispute: { fr: 'Litige', en: 'Dispute' },
  kyc: { fr: 'Vérification d’identité', en: 'Identity verification' },
  review: { fr: 'Avis', en: 'Review' },
  system: { fr: 'Système', en: 'System' },
};

export function getNotificationTypeLabel(
  value: unknown,
  language: Language,
): string {
  return resolveLabel(NOTIFICATION_TYPE_LABELS, value, language);
}

/* ------------------------------------------------------------------ *
 * Rôles utilisateur (UserRole)
 * ------------------------------------------------------------------ */

const ROLE_LABELS: LabelMap = {
  sender: { fr: 'Expéditeur', en: 'Sender' },
  traveler: { fr: 'Voyageur', en: 'Traveler' },
  recipient: { fr: 'Destinataire', en: 'Recipient' },
  admin: { fr: 'Administrateur', en: 'Admin' },
};

export function getRoleLabel(value: unknown, language: Language): string {
  return resolveLabel(ROLE_LABELS, value, language);
}
