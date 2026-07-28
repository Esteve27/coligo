'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  apiJson,
  getUserProfile,
  getUserToken,
  type AuthUser,
} from '../../lib/api';
import { type Language } from '../../lib/i18n';
import { useLanguage } from '../../lib/useLanguage';
import AppNavbar from '../components/AppNavbar';

type NotificationStatus = 'unread' | 'read' | 'archived' | string;

type NotificationItem = {
  id: string;
  userId: string;
  title: string;
  message: string;
  type?: string;
  channel?: string;
  status: NotificationStatus;
  data?: Record<string, unknown>;
  readAt?: string;
  createdAt?: string;
  updatedAt?: string;
};

type TranslationPair = {
  fr: string;
  en: string;
  aliases?: string[];
};

const uiText = {
  fr: {
    subtitle: 'Notifications',
    heroEyebrow: 'Notifications',
    heroTitle: 'Centre de notifications.',
    heroDescription:
      'Retrouvez les alertes liées aux réservations, paiements, remboursements, litiges, support et étapes de livraison.',
    unreadLabel: 'Non lues',
    userRecent: (name?: string) =>
      name
        ? `${name}, voici vos notifications récentes.`
        : 'Voici vos notifications récentes.',
    sectionTitle: 'Vos notifications',
    sectionDescription:
      'Cliquez sur une notification pour ouvrir directement l’élément concerné.',
    markAllAsRead: 'Tout marquer comme lu',
    markAsReadOne: 'Marquer comme lu',
    updating: 'Mise à jour...',
    loading: 'Chargement des notifications...',
    noNotificationTitle: 'Aucune notification.',
    noNotificationText:
      'Les nouvelles alertes liées à vos réservations, paiements et tickets support apparaîtront ici.',
    backToAccount: 'Retour à mon espace',
    openLabel: 'Cliquer pour ouvrir',
    readAt: 'Lu le',
    loadError: 'Impossible de charger vos notifications.',
    markOneError: 'Impossible de marquer cette notification comme lue.',
    markAllError: 'Impossible de marquer toutes les notifications comme lues.',
    markAllSuccess: 'Toutes les notifications ont été marquées comme lues.',
  },
  en: {
    subtitle: 'Notifications',
    heroEyebrow: 'Notifications',
    heroTitle: 'Notification center.',
    heroDescription:
      'Find alerts related to bookings, payments, refunds, disputes, support and delivery steps.',
    unreadLabel: 'Unread',
    userRecent: (name?: string) =>
      name
        ? `${name}, here are your recent notifications.`
        : 'Here are your recent notifications.',
    sectionTitle: 'Your notifications',
    sectionDescription: 'Click a notification to open the related item directly.',
    markAllAsRead: 'Mark all as read',
    markAsReadOne: 'Mark as read',
    updating: 'Updating...',
    loading: 'Loading notifications...',
    noNotificationTitle: 'No notifications.',
    noNotificationText:
      'New alerts linked to your bookings, payments and support tickets will appear here.',
    backToAccount: 'Back to my account',
    openLabel: 'Click to open',
    readAt: 'Read on',
    loadError: 'Unable to load your notifications.',
    markOneError: 'Unable to mark this notification as read.',
    markAllError: 'Unable to mark all notifications as read.',
    markAllSuccess: 'All notifications have been marked as read.',
  },
};

const notificationPairs: TranslationPair[] = [
  // Notification titles
  { fr: 'Nouvelle réservation', en: 'New booking', aliases: ['Nouvelle booking'] },
  { fr: 'Réservation acceptée', en: 'Booking accepted' },
  { fr: 'Réservation annulée', en: 'Booking cancelled' },
  { fr: 'Réservation annulée et remboursée', en: 'Booking cancelled and refunded' },
  { fr: 'Colis en transit', en: 'Parcel in transit' },
  { fr: 'Colis remis au voyageur', en: 'Parcel handed to the traveler' },
  { fr: 'Livraison confirmée', en: 'Delivery confirmed' },
  { fr: 'Livraison finalisée', en: 'Delivery completed' },
  { fr: 'Paiement confirmé', en: 'Payment confirmed' },
  { fr: 'Paiement reçu pour une livraison', en: 'Payment received for a delivery', aliases: ['payment reçu pour une livraison'] },
  { fr: 'Paiement libéré', en: 'Payment released' },
  { fr: 'Remboursement confirmé', en: 'Refund confirmed' },
  { fr: 'Versement disponible', en: 'Payout available', aliases: ['Payout disponible'] },
  { fr: 'Versement payé', en: 'Payout paid', aliases: ['Payout payé'] },
  { fr: 'Litige ouvert', en: 'Dispute opened' },
  { fr: 'Litige signalé', en: 'Dispute reported' },
  { fr: 'Litige en analyse', en: 'Dispute under review' },
  { fr: 'Litige résolu', en: 'Dispute resolved' },
  { fr: 'Litige résolu : remboursement', en: 'Dispute resolved: refund' },
  { fr: 'Litige résolu : remboursement expéditeur', en: 'Dispute resolved: sender refund' },
  { fr: 'Litige résolu : remboursement partiel', en: 'Dispute resolved: partial refund' },
  { fr: 'KYC approuvé', en: 'Identity verification approved' },
  { fr: 'KYC rejeté', en: 'Identity verification rejected' },
  { fr: 'Nouvel avis reçu', en: 'New review received' },
  { fr: 'Avis reçu', en: 'Review received' },
  { fr: 'Nouveau message', en: 'New message' },
  { fr: 'Message signalé', en: 'Message reported' },
  { fr: 'Message suspect détecté par IA', en: 'Suspicious message detected by AI' },
  { fr: 'Message modéré', en: 'Message moderated' },
  { fr: 'Réponse du support ColiTrip', en: 'ColiTrip support reply' },
  { fr: 'Ticket support mis à jour', en: 'Support ticket updated' },
  { fr: 'Réponse utilisateur au ticket', en: 'User reply to ticket' },

  // Notification messages
  {
    fr: 'Un expéditeur a réservé votre trajet. Vous pouvez accepter ou refuser la réservation.',
    en: 'A sender booked your trip. You can accept or decline the booking.',
  },
  {
    fr: 'Le voyageur a accepté votre réservation. Vous pouvez maintenant procéder au paiement.',
    en: 'The traveler accepted your booking. You can now proceed to payment.',
    aliases: ['Le traveler a accepté votre réservation. Vous pouvez maintenant procéder au payment.'],
  },
  {
    fr: 'Votre colis est maintenant en transit vers sa destination.',
    en: 'Your parcel is now in transit to its destination.',
  },
  {
    fr: 'Un litige a été signalé sur cette réservation. Une intervention sera nécessaire.',
    en: 'A dispute has been reported for this booking. An intervention will be required.',
  },
  {
    fr: 'Le code de remise a été validé. Le voyageur a confirmé la récupération du colis.',
    en: 'The pickup code has been confirmed. The traveler confirmed parcel pickup.',
    aliases: ['Le code de remise a été validé. Le traveler a confirmé la récupération du parcel.'],
  },
  {
    fr: 'Le code de livraison a été validé. La réservation est maintenant marquée comme livrée.',
    en: 'The delivery code has been confirmed. The booking is now marked as delivered.',
    aliases: ['The delivery code has been confirmed. The booking is now marked as delivered.'],
  },
  {
    fr: 'Le paiement de l’expéditeur est confirmé. Vous pouvez poursuivre la livraison.',
    en: 'The sender payment is confirmed. You can continue the delivery.',
    aliases: ['Le payment de l’expéditeur est confirmé. Vous pouvez poursuivre la delivery.'],
  },
  {
    fr: 'Une réservation payée a été annulée avant le début de la livraison. La capacité du trajet a été restaurée.',
    en: 'A paid booking was cancelled before delivery started. The trip capacity has been restored.',
  },
  {
    fr: 'La livraison est terminée et le paiement du voyageur a été libéré.',
    en: 'The delivery is completed and the traveler payment has been released.',
  },
  {
    fr: 'Votre litige a été ouvert. L’équipe ColiTrip analysera le dossier.',
    en: 'Your dispute has been opened. The ColiTrip team will review the case.',
  },
  {
    fr: 'Un litige a été ouvert sur une réservation qui vous concerne.',
    en: 'A dispute has been opened on a booking involving you.',
  },
  {
    fr: 'Votre vérification d’identité a été approuvée.',
    en: 'Your identity verification has been approved.',
  },
  {
    fr: 'Votre vérification d’identité a été rejetée.',
    en: 'Your identity verification has been rejected.',
  },
  {
    fr: 'L’analyse IA a signalé un message dans une conversation ColiTrip.',
    en: 'The AI analysis flagged a message in a ColiTrip conversation.',
  },
  {
    fr: 'Le support ColiTrip a répondu à votre ticket.',
    en: 'ColiTrip support replied to your ticket.',
  },
];

const exactNotificationMap = new Map<string, TranslationPair>();

for (const pair of notificationPairs) {
  for (const value of [pair.fr, pair.en, ...(pair.aliases ?? [])]) {
    exactNotificationMap.set(normalizeKey(value), pair);
  }
}

const supportStatusLabels: Record<string, { fr: string; en: string }> = {
  open: { fr: 'ouvert', en: 'open' },
  opened: { fr: 'ouvert', en: 'open' },
  ouvert: { fr: 'ouvert', en: 'open' },
  'in progress': { fr: 'en cours de traitement', en: 'in progress' },
  in_progress: { fr: 'en cours de traitement', en: 'in progress' },
  'en cours': { fr: 'en cours de traitement', en: 'in progress' },
  'en cours de traitement': { fr: 'en cours de traitement', en: 'in progress' },
  resolved: { fr: 'résolu', en: 'resolved' },
  résolu: { fr: 'résolu', en: 'resolved' },
  closed: { fr: 'fermé', en: 'closed' },
  fermé: { fr: 'fermé', en: 'closed' },
};

function normalizeList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];

  if (
    typeof data === 'object' &&
    data !== null &&
    'items' in data &&
    Array.isArray((data as { items: unknown }).items)
  ) {
    return (data as { items: T[] }).items;
  }

  if (
    typeof data === 'object' &&
    data !== null &&
    'data' in data &&
    Array.isArray((data as { data: unknown }).data)
  ) {
    return (data as { data: T[] }).data;
  }

  return [];
}

function normalize(value: unknown): string {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function normalizeKey(value: unknown): string {
  return normalize(value)
    .toLowerCase()
    .replace(/[“”]/g, '"')
    .replace(/[’]/g, "'")
    .replace(/\s+/g, ' ');
}

function formatDateTime(value: string | undefined, language: Language) {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString(language === 'fr' ? 'fr-CA' : 'en-CA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getDataString(
  data: Record<string, unknown> | undefined,
  key: string,
) {
  const value = data?.[key];

  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : '';
}

function getDataNumber(
  data: Record<string, unknown> | undefined,
  key: string,
) {
  const value = data?.[key];

  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === 'string') {
    const parsed = Number(value.replace(',', '.'));

    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return null;
}

function isSupportNotification(notification: NotificationItem) {
  const source = getDataString(notification.data, 'source');
  const ticketId = getDataString(notification.data, 'ticketId');
  const url = getDataString(notification.data, 'url');

  return (
    Boolean(ticketId) ||
    url.startsWith('/support') ||
    source.startsWith('support_ticket')
  );
}

function getTypeLabel(notification: NotificationItem, language: Language) {
  if (isSupportNotification(notification)) {
    return language === 'fr' ? 'Assistance' : 'Support';
  }

  const labels: Record<string, { fr: string; en: string }> = {
    booking: { fr: 'Réservation', en: 'Booking' },
    payment: { fr: 'Paiement', en: 'Payment' },
    payout: { fr: 'Versement', en: 'Payout' },
    dispute: { fr: 'Litige', en: 'Dispute' },
    kyc: { fr: 'Vérification', en: 'Verification' },
    review: { fr: 'Avis', en: 'Review' },
    system: { fr: 'Système', en: 'System' },
  };

  const key = (notification.type ?? 'system').toLowerCase();

  return labels[key]?.[language] ?? notification.type ?? labels.system[language];
}

function getNotificationTypeKey(notification: NotificationItem): string {
  if (isSupportNotification(notification)) {
    return 'support';
  }

  const known = ['booking', 'payment', 'payout', 'dispute', 'kyc', 'review', 'system'];
  const key = (notification.type ?? 'system').toLowerCase();

  return known.includes(key) ? key : 'system';
}

function getNotificationTypeIcon(typeKey: string): string {
  const icons: Record<string, string> = {
    booking: 'R',
    payment: '$',
    payout: '↗',
    dispute: '!',
    kyc: 'ID',
    review: '★',
    support: '?',
    system: 'i',
  };

  return icons[typeKey] ?? icons.system;
}

function getStatusLabel(status: string | undefined, language: Language) {
  if (status === 'unread') return language === 'fr' ? 'Non lue' : 'Unread';
  if (status === 'read') return language === 'fr' ? 'Lue' : 'Read';
  if (status === 'archived') return language === 'fr' ? 'Archivée' : 'Archived';

  return status ?? '—';
}

function translateSupportStatus(value: string, language: Language) {
  const key = normalizeKey(value);

  return supportStatusLabels[key]?.[language] ?? value;
}

function formatAmountForLanguage(amount: string, language: Language) {
  if (language === 'en') return amount.replace(',', '.');

  return amount.replace('.', ',');
}

function applyNotificationPatterns(value: string, language: Language) {
  const normalized = normalize(value);

  const ticketStatusFr = normalized.match(
    /^Votre ticket ["“](.+?)["”] est maintenant (.+)\.$/i,
  );
  if (ticketStatusFr) {
    const [, subject, status] = ticketStatusFr;
    return language === 'fr'
      ? `Votre ticket « ${subject} » est maintenant ${translateSupportStatus(status, 'fr')}.`
      : `Your ticket “${subject}” is now ${translateSupportStatus(status, 'en')}.`;
  }

  const ticketStatusEn = normalized.match(
    /^Your ticket ["“](.+?)["”] is now (.+)\.$/i,
  );
  if (ticketStatusEn) {
    const [, subject, status] = ticketStatusEn;
    return language === 'fr'
      ? `Votre ticket « ${subject} » est maintenant ${translateSupportStatus(status, 'fr')}.`
      : `Your ticket “${subject}” is now ${translateSupportStatus(status, 'en')}.`;
  }

  const supportReplyFr = normalized.match(
    /^Le support ColiTrip a répondu à votre ticket\s*:\s*(.+)\.$/i,
  );
  if (supportReplyFr) {
    const [, subject] = supportReplyFr;
    return language === 'fr'
      ? `Le support ColiTrip a répondu à votre ticket : ${subject}.`
      : `ColiTrip support replied to your ticket: ${subject}.`;
  }

  const supportReplyEn = normalized.match(
    /^ColiTrip support replied to your ticket\s*:?\s*(.+)\.$/i,
  );
  if (supportReplyEn) {
    const [, subject] = supportReplyEn;
    return language === 'fr'
      ? `Le support ColiTrip a répondu à votre ticket : ${subject}.`
      : `ColiTrip support replied to your ticket: ${subject}.`;
  }

  const paymentConfirmedFr = normalized.match(
    /^Votre paiement de ([\d.,]+) USD a été confirmé\.$/i,
  );
  if (paymentConfirmedFr) {
    const amount = formatAmountForLanguage(paymentConfirmedFr[1], language);
    return language === 'fr'
      ? `Votre paiement de ${amount} USD a été confirmé.`
      : `Your payment of ${amount} USD has been confirmed.`;
  }

  const paymentConfirmedEn = normalized.match(
    /^Your payment of ([\d.,]+) USD has been confirmed\.$/i,
  );
  if (paymentConfirmedEn) {
    const amount = formatAmountForLanguage(paymentConfirmedEn[1], language);
    return language === 'fr'
      ? `Votre paiement de ${amount} USD a été confirmé.`
      : `Your payment of ${amount} USD has been confirmed.`;
  }

  const refundFr = normalized.match(
    /^Votre remboursement de ([\d.,]+) USD a été initié\.$/i,
  );
  if (refundFr) {
    const amount = formatAmountForLanguage(refundFr[1], language);
    return language === 'fr'
      ? `Votre remboursement de ${amount} USD a été initié.`
      : `Your refund of ${amount} USD has been initiated.`;
  }

  const refundEn = normalized.match(
    /^Your refund of ([\d.,]+) USD has been initiated\.$/i,
  );
  if (refundEn) {
    const amount = formatAmountForLanguage(refundEn[1], language);
    return language === 'fr'
      ? `Votre remboursement de ${amount} USD a été initié.`
      : `Your refund of ${amount} USD has been initiated.`;
  }

  const payoutAvailableFr = normalized.match(
    /^Votre (?:payout|versement) de ([\d.,]+) USD est maintenant payable\.$/i,
  );
  if (payoutAvailableFr) {
    const amount = formatAmountForLanguage(payoutAvailableFr[1], language);
    return language === 'fr'
      ? `Votre versement de ${amount} USD est maintenant disponible.`
      : `Your payout of ${amount} USD is now available.`;
  }

  const payoutPaidFr = normalized.match(
    /^Votre (?:payout|versement) de ([\d.,]+) USD a été marqué comme payé\.$/i,
  );
  if (payoutPaidFr) {
    const amount = formatAmountForLanguage(payoutPaidFr[1], language);
    return language === 'fr'
      ? `Votre versement de ${amount} USD a été marqué comme payé.`
      : `Your payout of ${amount} USD has been marked as paid.`;
  }

  const releasedFr = normalized.match(
    /^Votre paiement voyageur de ([\d.,]+) USD a été libéré\.$/i,
  );
  if (releasedFr) {
    const amount = formatAmountForLanguage(releasedFr[1], language);
    return language === 'fr'
      ? `Votre paiement voyageur de ${amount} USD a été libéré.`
      : `Your traveler payment of ${amount} USD has been released.`;
  }

  const reviewFr = normalized.match(
    /^Vous avez reçu un avis(?:\s+(de\s+l[’']?(?:expéditeur|sender)|du\s+(?:voyageur|traveler)|de\s+(?:l[’']?)?(?:expéditeur|voyageur|sender|traveler)))?\s+avec une note de ([\d.,]+)\/5\.?$/i,
  );
  if (reviewFr) {
    const role = normalizeKey(reviewFr[1] ?? 'du voyageur');
    const rating = reviewFr[2];
    const author = role.includes('expediteur') || role.includes('sender')
      ? { fr: 'de l’expéditeur', en: 'the sender' }
      : { fr: 'du voyageur', en: 'the traveler' };
    return language === 'fr'
      ? `Vous avez reçu un avis ${author.fr} avec une note de ${rating}/5.`
      : `You received a review from ${author.en} with a rating of ${rating}/5.`;
  }

  const reviewEn = normalized.match(
    /^You received a review from (?:the )?(sender|traveler) with a rating of ([\d.,]+)\/5\.?$/i,
  );
  if (reviewEn) {
    const author = reviewEn[1].toLowerCase() === 'sender'
      ? { fr: 'de l’expéditeur', en: 'the sender' }
      : { fr: 'du voyageur', en: 'the traveler' };
    return language === 'fr'
      ? `Vous avez reçu un avis ${author.fr} avec une note de ${reviewEn[2]}/5.`
      : `You received a review from ${author.en} with a rating of ${reviewEn[2]}/5.`;
  }

  return '';
}

function applyNotificationFallback(value: string, language: Language) {
  let next = value;

  if (language === 'fr') {
    const replacements: Array<[RegExp, string]> = [
      [/\bNotification center\.?/gi, 'Centre de notifications.'],
      [/\bYour notifications\b/gi, 'Vos notifications'],
      [/\bUnread\b/gi, 'Non lues'],
      [/\bRead\b/gi, 'Lue'],
      [/\bClick to open\b/gi, 'Cliquer pour ouvrir'],
      [/\bBooking accepted\b/gi, 'Réservation acceptée'],
      [/\bDelivery confirmed\b/gi, 'Livraison confirmée'],
      [/\bPayment confirmed\b/gi, 'Paiement confirmé'],
      [/\bParcel in transit\b/gi, 'Colis en transit'],
      [/\bNew booking\b/gi, 'Nouvelle réservation'],
      [/\bBooking\b/g, 'Réservation'],
      [/\bbooking\b/g, 'réservation'],
      [/\bBookings\b/g, 'Réservations'],
      [/\bbookings\b/g, 'réservations'],
      [/\bPayment\b/g, 'Paiement'],
      [/\bpayment\b/g, 'paiement'],
      [/\bPayments\b/g, 'Paiements'],
      [/\bpayments\b/g, 'paiements'],
      [/\bTraveler\b/g, 'Voyageur'],
      [/\btraveler\b/g, 'voyageur'],
      [/\bSender\b/g, 'Expéditeur'],
      [/\bsender\b/g, 'expéditeur'],
      [/\bParcel\b/g, 'Colis'],
      [/\bparcel\b/g, 'colis'],
      [/\bDispute\b/g, 'Litige'],
      [/\bdispute\b/g, 'litige'],
      [/\bDelivery\b/g, 'Livraison'],
      [/\bdelivery\b/g, 'livraison'],
      [/\bdelivered\b/g, 'livrée'],
      [/\brefunds\b/gi, 'remboursements'],
      [/\breimbursements\b/gi, 'remboursements'],
    ];

    for (const [pattern, replacement] of replacements) {
      next = next.replace(pattern, replacement);
    }

    return next;
  }

  const replacements: Array<[RegExp, string]> = [
    [/\bCentre de notifications\.?/gi, 'Notification center.'],
    [/\bVos notifications\b/gi, 'Your notifications'],
    [/\bNon lues\b/gi, 'Unread'],
    [/\bNon lue\b/gi, 'Unread'],
    [/\bLue\b/gi, 'Read'],
    [/\bCliquer pour ouvrir\b/gi, 'Click to open'],
    [/\bRéservation acceptée\b/gi, 'Booking accepted'],
    [/\bLivraison terminée\b/gi, 'Delivery completed'],
    [/\bLivraison confirmée\b/gi, 'Delivery confirmed'],
    [/\bPaiement confirmé\b/gi, 'Payment confirmed'],
    [/\bColis en transit\b/gi, 'Parcel in transit'],
    [/\bColis remis au voyageur\b/gi, 'Parcel handed to the traveler'],
    [/\bNouvelle réservation\b/gi, 'New booking'],
    [/\bNouvel avis reçu\b/gi, 'New review received'],
    [/\bAvis reçu\b/gi, 'Review received'],
    [/\bRéservations\b/g, 'Bookings'],
    [/\bréservations\b/g, 'bookings'],
    [/\bRéservation\b/g, 'Booking'],
    [/\bréservation\b/g, 'booking'],
    [/\bPaiements\b/g, 'Payments'],
    [/\bpaiements\b/g, 'payments'],
    [/\bPaiement\b/g, 'Payment'],
    [/\bpaiement\b/g, 'payment'],
    [/\bVoyageur\b/g, 'Traveler'],
    [/\bvoyageur\b/g, 'traveler'],
    [/\bExpéditeur\b/g, 'Sender'],
    [/\bexpéditeur\b/g, 'sender'],
    [/\bColis\b/g, 'Parcel'],
    [/\bcolis\b/g, 'parcel'],
    [/\bLitige\b/g, 'Dispute'],
    [/\blitige\b/g, 'dispute'],
    [/\bLivraison\b/g, 'Delivery'],
    [/\blivraison\b/g, 'delivery'],
    [/\blivrée\b/g, 'delivered'],
    [/\bremboursements\b/gi, 'refunds'],
  ];

  for (const [pattern, replacement] of replacements) {
    next = next.replace(pattern, replacement);
  }

  return next;
}

function translateNotificationText(value: string | undefined, language: Language) {
  const normalized = normalize(value);

  if (!normalized) return '';

  const exact = exactNotificationMap.get(normalizeKey(normalized));
  if (exact) return exact[language];

  const patterned = applyNotificationPatterns(normalized, language);
  if (patterned) return patterned;

  return applyNotificationFallback(normalized, language);
}

function getReviewAuthorLabel(notification: NotificationItem) {
  const reviewType = normalizeKey(getDataString(notification.data, 'reviewType'));
  const messageKey = normalizeKey(notification.message);

  if (reviewType === 'sender_to_traveler' || messageKey.includes('expediteur') || messageKey.includes('expéditeur') || messageKey.includes('sender')) {
    return { fr: 'de l’expéditeur', en: 'the sender' };
  }

  return { fr: 'du voyageur', en: 'the traveler' };
}

function getReviewRating(notification: NotificationItem) {
  const dataRating = getDataNumber(notification.data, 'rating');

  if (dataRating !== null) {
    return String(dataRating).replace('.', ',');
  }

  const match = normalize(notification.message).match(/([0-9]+(?:[,.][0-9]+)?)\s*\/\s*5/);

  return match?.[1] ?? '';
}

function translateNotificationTitle(notification: NotificationItem, language: Language) {
  const type = normalizeKey(notification.type);

  if (type === 'review') {
    return language === 'fr' ? 'Nouvel avis reçu' : 'New review received';
  }

  return translateNotificationText(notification.title, language);
}

function translateNotificationMessage(notification: NotificationItem, language: Language) {
  const type = normalizeKey(notification.type);

  if (type === 'review') {
    const author = getReviewAuthorLabel(notification);
    const rating = getReviewRating(notification);

    if (language === 'fr') {
      return rating
        ? `Vous avez reçu un avis ${author.fr} avec une note de ${rating}/5.`
        : `Vous avez reçu un avis ${author.fr}.`;
    }

    return rating
      ? `You received a review from ${author.en} with a rating of ${rating.replace(',', '.')}/5.`
      : `You received a review from ${author.en}.`;
  }

  return translateNotificationText(notification.message, language);
}

function getNotificationLink(notification: NotificationItem) {
  const url = getDataString(notification.data, 'url');

  if (url.startsWith('/')) {
    return url;
  }

  const ticketId = getDataString(notification.data, 'ticketId');

  if (ticketId) {
    return `/support?ticketId=${encodeURIComponent(ticketId)}`;
  }

  const bookingId = getDataString(notification.data, 'bookingId');

  if (bookingId) {
    return '/bookings';
  }

  const paymentId = getDataString(notification.data, 'paymentId');

  if (paymentId) {
    return '/bookings';
  }

  const disputeId = getDataString(notification.data, 'disputeId');

  if (disputeId) {
    return '/disputes';
  }

  return '';
}

function dispatchNotificationsUpdated() {
  window.dispatchEvent(new Event('coligo-notifications-updated'));
}

export default function NotificationsPage() {
  const { language } = useLanguage();
  const text = uiText[language];
  const [user, setUser] = useState<AuthUser | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const unreadCount = useMemo(() => {
    return notifications.filter((item) => item.status === 'unread').length;
  }, [notifications]);

  useEffect(() => {
    async function loadNotifications() {
      const token = getUserToken();
      const profile = getUserProfile();

      if (!token) {
        window.location.href = '/login';
        return;
      }

      setUser(profile);
      setLoading(true);
      setError('');
      setSuccess('');

      try {
        const data = await apiJson<unknown>('/notifications/me', {
          method: 'GET',
          token,
        });

        setNotifications(normalizeList<NotificationItem>(data));
        dispatchNotificationsUpdated();
      } catch (err) {
        setError(err instanceof Error ? err.message : text.loadError);
      } finally {
        setLoading(false);
      }
    }

    loadNotifications();
  }, [text.loadError]);

  async function markAsRead(notification: NotificationItem) {
    const token = getUserToken();

    if (!token) {
      window.location.href = '/login';
      return;
    }

    if (notification.status === 'read') return;

    setActionLoadingId(notification.id);
    setError('');
    setSuccess('');

    try {
      const updated = await apiJson<NotificationItem>(
        `/notifications/${notification.id}/read`,
        {
          method: 'PATCH',
          token,
        },
      );

      setNotifications((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );

      dispatchNotificationsUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : text.markOneError);
    } finally {
      setActionLoadingId('');
    }
  }

  async function markAllAsRead() {
    const token = getUserToken();

    if (!token) {
      window.location.href = '/login';
      return;
    }

    setActionLoadingId('all');
    setError('');
    setSuccess('');

    try {
      await apiJson('/notifications/me/read-all', {
        method: 'PATCH',
        token,
      });

      setNotifications((current) =>
        current.map((item) =>
          item.status === 'unread'
            ? {
                ...item,
                status: 'read',
                readAt: new Date().toISOString(),
              }
            : item,
        ),
      );

      setSuccess(text.markAllSuccess);
      dispatchNotificationsUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : text.markAllError);
    } finally {
      setActionLoadingId('');
    }
  }

  async function openNotification(notification: NotificationItem) {
    const link = getNotificationLink(notification);

    if (!link || actionLoadingId) return;

    if (notification.status === 'unread') {
      await markAsRead(notification);
    }

    window.location.href = link;
  }

  function handleNotificationKeyDown(
    event: React.KeyboardEvent<HTMLElement>,
    notification: NotificationItem,
  ) {
    if (event.key !== 'Enter' && event.key !== ' ') return;

    const link = getNotificationLink(notification);

    if (!link) return;

    event.preventDefault();
    openNotification(notification);
  }

  return (
    <main className="account-page notifications-page" data-coligo-no-translate>
      <AppNavbar subtitle={text.subtitle} />

      <section className="account-hero">
        <div>
          <span className="eyebrow">{text.heroEyebrow}</span>

          <h1>{text.heroTitle}</h1>

          <p>{text.heroDescription}</p>
        </div>

        <div className="account-profile-card">
          <span>{text.unreadLabel}</span>
          <strong>{unreadCount}</strong>
          <p>{text.userRecent(user?.firstName)}</p>
        </div>
      </section>

      <section className="notifications-section">
        <div className="notifications-toolbar">
          <div>
            <h2>{text.sectionTitle}</h2>
            <p>{text.sectionDescription}</p>
          </div>

          <button
            type="button"
            className="btn secondary"
            disabled={actionLoadingId === 'all' || unreadCount === 0}
            onClick={markAllAsRead}
          >
            {actionLoadingId === 'all' ? text.updating : text.markAllAsRead}
          </button>
        </div>

        {loading ? (
          <div className="notifications-skeleton-list" aria-hidden="true">
            <div className="notification-skeleton-card" />
            <div className="notification-skeleton-card" />
            <div className="notification-skeleton-card" />
            <div className="notification-skeleton-card" />
          </div>
        ) : null}

        {error ? <p className="form-error">{translateNotificationText(error, language)}</p> : null}
        {success ? <p className="form-success">{success}</p> : null}

        {!loading && !error && notifications.length === 0 ? (
          <div className="empty-state-card">
            <h2>{text.noNotificationTitle}</h2>
            <p>{text.noNotificationText}</p>
            <Link href="/account" className="btn primary">
              {text.backToAccount}
            </Link>
          </div>
        ) : null}

        {!loading && notifications.length > 0 ? (
          <div className="notifications-list">
            {notifications.map((notification) => {
              const link = getNotificationLink(notification);
              const isUnread = notification.status === 'unread';
              const isUpdating = actionLoadingId === notification.id;
              const isClickable = Boolean(link);
              const typeKey = getNotificationTypeKey(notification);
              const isUrgent = typeKey === 'dispute' || typeKey === 'kyc';
              const translatedTitle = translateNotificationTitle(
                notification,
                language,
              );
              const translatedMessage = translateNotificationMessage(
                notification,
                language,
              );

              return (
                <article
                  key={notification.id}
                  className={[
                    'notification-card',
                    `type-${typeKey}`,
                    isUnread ? 'unread' : '',
                    isUrgent ? 'urgent' : '',
                    isClickable ? 'clickable' : '',
                    isUpdating ? 'updating' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  role={isClickable ? 'button' : undefined}
                  tabIndex={isClickable ? 0 : undefined}
                  onClick={() => {
                    if (isClickable) {
                      openNotification(notification);
                    }
                  }}
                  onKeyDown={(event) =>
                    handleNotificationKeyDown(event, notification)
                  }
                >
                  <span className="notification-type-icon" aria-hidden="true">
                    {getNotificationTypeIcon(typeKey)}
                  </span>

                  <div className="notification-card-main">
                    <div className="notification-card-top">
                      <span className="notification-type">
                        {getTypeLabel(notification, language)}
                      </span>

                      <span className="notification-date">
                        {formatDateTime(notification.createdAt, language)}
                      </span>
                    </div>

                    <h2>
                      {isUnread ? (
                        <span
                          className="notification-unread-dot"
                          aria-hidden="true"
                        />
                      ) : null}
                      {translatedTitle}
                    </h2>

                    <p>{translatedMessage}</p>

                    <div className="notification-meta">
                      <span className="notification-status">
                        {getStatusLabel(notification.status, language)}
                      </span>

                      {notification.readAt ? (
                        <span className="notification-readat">
                          {text.readAt} {formatDateTime(notification.readAt, language)}
                        </span>
                      ) : null}

                      {isClickable ? (
                        <span className="notification-open">{text.openLabel}</span>
                      ) : null}

                      {isUnread && !isClickable ? (
                        <button
                          type="button"
                          className="notification-mark-read-btn"
                          disabled={isUpdating}
                          onClick={(event) => {
                            event.stopPropagation();
                            markAsRead(notification);
                          }}
                        >
                          {isUpdating ? text.updating : text.markAsReadOne}
                        </button>
                      ) : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : null}
      </section>

      <style jsx>{`
        .notification-card.clickable {
          cursor: pointer;
          transition:
            transform 0.18s ease,
            border-color 0.18s ease,
            box-shadow 0.18s ease;
        }

        .notification-card.clickable:hover {
          border-color: rgba(5, 184, 202, 0.45);
          box-shadow: 0 22px 55px rgba(15, 23, 42, 0.1);
          transform: translateY(-1px);
        }

        .notification-card.clickable:focus {
          outline: 3px solid rgba(5, 184, 202, 0.25);
          outline-offset: 3px;
        }

        .notification-card.updating {
          opacity: 0.72;
          pointer-events: none;
        }
      `}</style>
    </main>
  );
}
