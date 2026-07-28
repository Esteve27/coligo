'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  apiJson,
  getActionBlockedFromError,
  getFriendlyApiErrorMessage,
  getUserProfile,
  getUserToken,
  type ActionBlockedInfo,
  type AuthUser,
} from '../../lib/api';
import ActionBlockedCard from '../components/ActionBlockedCard';
import ActionFeedback from '../components/ActionFeedback';
import AppNavbar from '../components/AppNavbar';
import { useLanguage } from '../../lib/useLanguage';
import { type Language } from '../../lib/i18n';

type DisputeStatus =
  | 'open'
  | 'under_review'
  | 'resolved'
  | 'rejected'
  | 'cancelled'
  | string;

type DisputeResolution =
  | 'none'
  | 'refund_sender'
  | 'release_traveler_payment'
  | 'partial_refund'
  | 'close_no_action'
  | string;

type DisputeItem = {
  id: string;
  bookingId?: string;
  senderId?: string;
  travelerId?: string;
  openedById?: string;
  reason?: string;
  message?: string;
  status?: DisputeStatus;
  resolution?: DisputeResolution;
  adminNote?: string;
  partialRefundUsd?: number;
  evidenceUrls?: string[];
  resolvedAt?: string;
  createdAt?: string;
  updatedAt?: string;
  booking?: {
    id?: string;
    status?: string;
    paymentStatus?: string;
  };
  sender?: {
    firstName?: string;
    lastName?: string;
    email?: string;
  };
  traveler?: {
    firstName?: string;
    lastName?: string;
    email?: string;
  };
};

const disputesText = {
  fr: {
    navSubtitle: 'Litiges',
    eyebrow: 'LITIGES',
    h1: 'Centre de résolution.',
    heroDesc:
      'Suivez vos dossiers ouverts sur vos réservations et les décisions prises par l\'équipe ColiTrip.',
    activeLabel: 'Litiges actifs',
    greetingWith: (name: string) => `${name}, voici vos dossiers en cours.`,
    greetingWithout: 'Voici vos dossiers en cours.',
    toolbarTitle: 'Mes litiges',
    toolbarDesc: 'Les litiges liés à vos réservations apparaissent ici.',
    viewBookings: 'Voir mes réservations',
    loading: 'Chargement des litiges...',
    emptyTitle: 'Aucun litige.',
    emptyDesc:
      'Pour ouvrir un litige, allez dans vos réservations puis cliquez sur « Ouvrir un litige ».',
    goToBookings: 'Voir mes réservations',
    noMessage: 'Aucun message fourni.',
    createdOn: 'Créé le',
    labelBooking: 'Réservation',
    labelSender: 'Expéditeur',
    labelTraveler: 'Voyageur',
    labelDecision: 'Décision',
    labelSummary: 'Résumé',
    labelAdminNote: 'Note administration',
    labelResolvedOn: 'Résolu le',
    labelYourRole: 'Votre rôle',
    roleSender: 'Expéditeur',
    roleTraveler: 'Voyageur',
    roleBoth: 'Expéditeur et voyageur',
    roleUnknown: '—',
    evidencePrefix: 'Lien',
    evidenceTitle: 'Liens fournis lors de l’ouverture',
    evidenceWarning:
      'Liens fournis par l’utilisateur, non vérifiés par ColiTrip. À ouvrir avec prudence.',
    errorLoad: 'Impossible de charger les litiges.',
    reasonParcelNotDelivered: 'Colis non livré',
    reasonDamagedParcel: 'Colis endommagé',
    reasonWrongItem: 'Mauvais article',
    reasonPaymentIssue: 'Problème de paiement',
    reasonTravelerNoShow: 'Voyageur absent',
    reasonSenderNoShow: 'Expéditeur absent',
    reasonProhibitedItem: 'Objet interdit',
    reasonLateDelivery: 'Livraison en retard',
    reasonLostParcel: 'Colis perdu',
    reasonOther: 'Autre',
    statusOpen: 'Ouvert',
    statusUnderReview: 'En cours d\'analyse',
    statusResolved: 'Résolu',
    statusRejected: 'Clôturé sans action',
    statusCancelled: 'Annulé',
    resolutionNone: 'Aucune décision',
    resolutionRefundSender: 'Remboursement expéditeur',
    resolutionReleaseTravelerPayment: 'Paiement voyageur libérable',
    resolutionPartialRefund: 'Remboursement partiel',
    resolutionCloseNoAction: 'Clôture sans action',
    summaryRefundSender: 'Le dossier a été résolu avec remboursement de l\'expéditeur.',
    summaryReleaseTraveler:
      'Le dossier a été résolu en faveur du voyageur. Son versement est désormais libérable et sera traité par l\'équipe ColiTrip.',
    summaryPartialRefundWith: (amount: string) =>
      `Le dossier a été résolu avec un remboursement partiel de ${amount}.`,
    summaryPartialRefund: 'Le dossier a été résolu avec un remboursement partiel.',
    summaryClosed: 'Le dossier a été clôturé sans action financière.',
    summaryUnderReview: 'Le dossier est en cours d\'examen par l\'équipe ColiTrip.',
    summaryDefault: 'Le litige est ouvert. L\'équipe ColiTrip analysera les informations fournies.',
  },
  en: {
    navSubtitle: 'Disputes',
    eyebrow: 'DISPUTES',
    h1: 'Resolution center.',
    heroDesc:
      'Track your open cases on your bookings and the decisions made by the ColiTrip team.',
    activeLabel: 'Active disputes',
    greetingWith: (name: string) => `${name}, here are your open cases.`,
    greetingWithout: 'Here are your open cases.',
    toolbarTitle: 'My disputes',
    toolbarDesc: 'Disputes linked to your bookings appear here.',
    viewBookings: 'View my bookings',
    loading: 'Loading disputes...',
    emptyTitle: 'No disputes.',
    emptyDesc:
      'To open a dispute, go to your bookings and click "Open a dispute".',
    goToBookings: 'View my bookings',
    noMessage: 'No message provided.',
    createdOn: 'Created on',
    labelBooking: 'Booking',
    labelSender: 'Sender',
    labelTraveler: 'Traveler',
    labelDecision: 'Decision',
    labelSummary: 'Summary',
    labelAdminNote: 'Admin note',
    labelResolvedOn: 'Resolved on',
    labelYourRole: 'Your role',
    roleSender: 'Sender',
    roleTraveler: 'Traveler',
    roleBoth: 'Sender and traveler',
    roleUnknown: '—',
    evidencePrefix: 'Link',
    evidenceTitle: 'Links provided when the case was opened',
    evidenceWarning:
      'Links provided by the user, not verified by ColiTrip. Open them with caution.',
    errorLoad: 'Unable to load disputes.',
    reasonParcelNotDelivered: 'Parcel not delivered',
    reasonDamagedParcel: 'Damaged parcel',
    reasonWrongItem: 'Wrong item',
    reasonPaymentIssue: 'Payment issue',
    reasonTravelerNoShow: 'Traveler no-show',
    reasonSenderNoShow: 'Sender no-show',
    reasonProhibitedItem: 'Prohibited item',
    reasonLateDelivery: 'Late delivery',
    reasonLostParcel: 'Lost parcel',
    reasonOther: 'Other',
    statusOpen: 'Open',
    statusUnderReview: 'Under review',
    statusResolved: 'Resolved',
    statusRejected: 'Closed with no action',
    statusCancelled: 'Cancelled',
    resolutionNone: 'No decision',
    resolutionRefundSender: 'Refund sender',
    resolutionReleaseTravelerPayment: 'Traveler payment ready for release',
    resolutionPartialRefund: 'Partial refund',
    resolutionCloseNoAction: 'Close with no action',
    summaryRefundSender: 'The case was resolved with a refund to the sender.',
    summaryReleaseTraveler:
      'The case was resolved in favour of the traveler. Their payment is now ready for release and will be processed by the ColiTrip team.',
    summaryPartialRefundWith: (amount: string) =>
      `The case was resolved with a partial refund of ${amount}.`,
    summaryPartialRefund: 'The case was resolved with a partial refund.',
    summaryClosed: 'The case was closed with no financial action.',
    summaryUnderReview: 'The case is being reviewed by the ColiTrip team.',
    summaryDefault: 'The dispute is open. The ColiTrip team will review the information provided.',
  },
};

type DisputesT = (typeof disputesText)['fr'];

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

function formatDateTime(value?: string, language: Language = 'fr') {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString(language === 'en' ? 'en-CA' : 'fr-CA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatMoney(value?: number, language: Language = 'fr') {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '';
  }

  return `${value.toLocaleString(language === 'en' ? 'en-CA' : 'fr-CA', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} USD`;
}

/** Référence lisible : l'identifiant technique complet n'est jamais montré. */
function getBookingReference(bookingId?: string) {
  if (!bookingId) return '—';

  return `#${bookingId.slice(0, 8).toUpperCase()}`;
}

function getUserRoleLabel(
  dispute: DisputeItem,
  userId: string | undefined,
  t: DisputesT,
) {
  if (!userId) return t.roleUnknown;

  const isSender = dispute.senderId === userId;
  const isTraveler = dispute.travelerId === userId;

  if (isSender && isTraveler) return t.roleBoth;
  if (isSender) return t.roleSender;
  if (isTraveler) return t.roleTraveler;

  return t.roleUnknown;
}

function getPersonName(person?: {
  firstName?: string;
  lastName?: string;
  email?: string;
}) {
  const fullName = `${person?.firstName ?? ''} ${person?.lastName ?? ''}`.trim();

  return fullName || person?.email || '—';
}

function getReasonLabel(reason?: string, t: DisputesT = disputesText.fr) {
  const labels: Record<string, string> = {
    parcel_not_delivered: t.reasonParcelNotDelivered,
    not_delivered: t.reasonParcelNotDelivered,
    parcel_damaged: t.reasonDamagedParcel,
    damaged_parcel: t.reasonDamagedParcel,
    wrong_item: t.reasonWrongItem,
    payment_issue: t.reasonPaymentIssue,
    traveler_no_show: t.reasonTravelerNoShow,
    sender_no_show: t.reasonSenderNoShow,
    prohibited_item: t.reasonProhibitedItem,
    late_delivery: t.reasonLateDelivery,
    lost_parcel: t.reasonLostParcel,
    other: t.reasonOther,
  };

  return labels[reason ?? 'other'] ?? reason ?? t.reasonOther;
}

function getStatusLabel(status?: string, t: DisputesT = disputesText.fr) {
  const labels: Record<string, string> = {
    open: t.statusOpen,
    under_review: t.statusUnderReview,
    resolved: t.statusResolved,
    rejected: t.statusRejected,
    cancelled: t.statusCancelled,
  };

  return labels[status ?? 'open'] ?? status ?? t.statusOpen;
}

function getResolutionLabel(resolution?: string, t: DisputesT = disputesText.fr) {
  const labels: Record<string, string> = {
    none: t.resolutionNone,
    refund_sender: t.resolutionRefundSender,
    release_traveler_payment: t.resolutionReleaseTravelerPayment,
    partial_refund: t.resolutionPartialRefund,
    close_no_action: t.resolutionCloseNoAction,
  };

  return labels[resolution ?? 'none'] ?? resolution ?? t.resolutionNone;
}

function getDisputeSummary(
  dispute: DisputeItem,
  t: DisputesT,
  language: Language,
) {
  const status = dispute.status ?? 'open';
  const resolution = dispute.resolution ?? 'none';

  if (status === 'resolved' && resolution === 'refund_sender') {
    return t.summaryRefundSender;
  }

  if (status === 'resolved' && resolution === 'release_traveler_payment') {
    return t.summaryReleaseTraveler;
  }

  if (status === 'resolved' && resolution === 'partial_refund') {
    const amount = formatMoney(dispute.partialRefundUsd, language);

    return amount ? t.summaryPartialRefundWith(amount) : t.summaryPartialRefund;
  }

  if (status === 'rejected' || resolution === 'close_no_action') {
    return t.summaryClosed;
  }

  if (status === 'under_review') {
    return t.summaryUnderReview;
  }

  return t.summaryDefault;
}

export default function DisputesPage() {
  const { language } = useLanguage();
  const t = disputesText[language];

  const [user, setUser] = useState<AuthUser | null>(null);
  const [disputes, setDisputes] = useState<DisputeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [blocked, setBlocked] = useState<ActionBlockedInfo | null>(null);

  const openCount = useMemo(() => {
    return disputes.filter((item) =>
      ['open', 'under_review'].includes(item.status ?? 'open'),
    ).length;
  }, [disputes]);

  const displayError = error === 'load_disputes_error' ? t.errorLoad : error;

  useEffect(() => {
    async function loadDisputes() {
      const token = getUserToken();
      const profile = getUserProfile();

      if (!token) {
        window.location.href = '/login';
        return;
      }

      setUser(profile);
      setLoading(true);
      setError('');
      setBlocked(null);

      try {
        const data = await apiJson<unknown>('/disputes/me', {
          method: 'GET',
          token,
        });

        setDisputes(normalizeList<DisputeItem>(data));
      } catch (err) {
        const blockedInfo = getActionBlockedFromError(err);

        if (blockedInfo) {
          setBlocked(blockedInfo);
          setError('');
        } else {
          setError(getFriendlyApiErrorMessage(err, 'load_disputes_error'));
        }
      } finally {
        setLoading(false);
      }
    }

    loadDisputes();
  }, []);

  return (
    <main className="account-page disputes-page">
      <AppNavbar subtitle={t.navSubtitle} />

      <section className="account-hero">
        <div>
          <span className="eyebrow">{t.eyebrow}</span>

          <h1>{t.h1}</h1>

          <p>{t.heroDesc}</p>
        </div>

        <div className="account-profile-card">
          <span>{t.activeLabel}</span>
          <strong>{openCount}</strong>
          <p>
            {user?.firstName
              ? t.greetingWith(user.firstName)
              : t.greetingWithout}
          </p>
        </div>
      </section>

      <section className="disputes-user-section">
        <div className="disputes-user-toolbar">
          <div>
            <h2>{t.toolbarTitle}</h2>
            <p>{t.toolbarDesc}</p>
          </div>

          <Link href="/bookings" className="btn secondary">
            {t.viewBookings}
          </Link>
        </div>

        {loading ? (
          <div className="account-loading">{t.loading}</div>
        ) : null}

        <ActionBlockedCard blocked={blocked} />

        <ActionFeedback
          type="error"
          message={displayError}
          onDismiss={() => setError('')}
        />

        {!loading && !blocked && !error && disputes.length === 0 ? (
          <div className="empty-state-card">
            <h2>{t.emptyTitle}</h2>
            <p>{t.emptyDesc}</p>

            <Link href="/bookings" className="btn primary">
              {t.goToBookings}
            </Link>
          </div>
        ) : null}

        {!loading && !blocked && disputes.length > 0 ? (
          <div className="disputes-user-list">
            {disputes.map((dispute) => (
              <article className="dispute-user-card" key={dispute.id}>
                <div className="dispute-user-card-header">
                  <div>
                    <span className={`dispute-user-status ${dispute.status}`}>
                      {getStatusLabel(dispute.status, t)}
                    </span>

                    <h2>{getReasonLabel(dispute.reason, t)}</h2>

                    <p>{dispute.message || t.noMessage}</p>
                  </div>

                  <div className="dispute-user-date">
                    <span>{t.createdOn}</span>
                    <strong>{formatDateTime(dispute.createdAt, language)}</strong>
                  </div>
                </div>

                <div className="dispute-user-grid">
                  <div>
                    <span>{t.labelBooking}</span>
                    <strong>{getBookingReference(dispute.bookingId)}</strong>
                  </div>

                  <div>
                    <span>{t.labelYourRole}</span>
                    <strong>{getUserRoleLabel(dispute, user?.id, t)}</strong>
                  </div>

                  <div>
                    <span>{t.labelSender}</span>
                    <strong>{getPersonName(dispute.sender)}</strong>
                  </div>

                  <div>
                    <span>{t.labelTraveler}</span>
                    <strong>{getPersonName(dispute.traveler)}</strong>
                  </div>

                  <div>
                    <span>{t.labelDecision}</span>
                    <strong>{getResolutionLabel(dispute.resolution, t)}</strong>
                  </div>
                </div>

                <div className="dispute-admin-note">
                  <span>{t.labelSummary}</span>
                  <p>{getDisputeSummary(dispute, t, language)}</p>
                </div>

                {dispute.adminNote ? (
                  <div className="dispute-admin-note">
                    <span>{t.labelAdminNote}</span>
                    <p>{dispute.adminNote}</p>
                  </div>
                ) : null}

                {dispute.resolvedAt ? (
                  <div className="dispute-admin-note">
                    <span>{t.labelResolvedOn}</span>
                    <p>{formatDateTime(dispute.resolvedAt, language)}</p>
                  </div>
                ) : null}

                {dispute.evidenceUrls && dispute.evidenceUrls.length > 0 ? (
                  <div className="dispute-evidence-block">
                    <span className="dispute-evidence-title">
                      {t.evidenceTitle}
                    </span>

                    <p className="dispute-evidence-warning">
                      {t.evidenceWarning}
                    </p>

                    <div className="dispute-evidence-list">
                      {dispute.evidenceUrls.map((url, index) => (
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer nofollow"
                          key={`${url}-${index}`}
                        >
                          {t.evidencePrefix} {index + 1}
                        </a>
                      ))}
                    </div>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        ) : null}
      </section>
    </main>
  );
}
