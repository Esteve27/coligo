'use client';

import Link from 'next/link';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { apiJson, getFriendlyApiErrorMessage, getUserToken } from '../../../lib/api';
import AppNavbar from '../../components/AppNavbar';
import { useLanguage } from '../../../lib/useLanguage';
import { type Language } from '../../../lib/i18n';

type BookingItem = {
  id: string;
  status?: string;
  paymentStatus?: string;
  parcel?: {
    title?: string;
    departureCity?: string;
    arrivalCity?: string;
  };
  trip?: {
    departureCity?: string;
    arrivalCity?: string;
  };
};

type DisputeReason =
  | 'parcel_not_delivered'
  | 'damaged_parcel'
  | 'wrong_item'
  | 'payment_issue'
  | 'traveler_no_show'
  | 'sender_no_show'
  | 'prohibited_item'
  | 'late_delivery'
  | 'lost_parcel'
  | 'other';

const newDisputeText = {
  fr: {
    navSubtitle: 'Ouvrir un litige',
    eyebrow: 'NOUVEAU LITIGE',
    h1: 'Ouvrir un dossier de litige.',
    heroDesc:
      'Décrivez clairement le problème. Le dossier sera lié à la réservation et visible par l\'équipe ColiTrip.',
    cardBookingLabel: 'Réservation',
    cardBookingSelected: 'Sélectionnée',
    cardBookingToChoose: 'À choisir',
    cardBookingDesc:
      'Un litige doit toujours être associé à une réservation existante.',
    labelBookingConcerned: 'Réservation concernée',
    placeholderBooking: 'Choisir une réservation',
    labelSelectedBooking: 'Réservation sélectionnée',
    bookingStatusPrefix: 'Statut : ',
    bookingPaymentPrefix: 'Paiement : ',
    labelReason: 'Motif du litige',
    labelMessage: 'Description du problème',
    placeholderMessage:
      'Décrivez ce qui s\'est passé avec autant de détails utiles que possible.',
    labelEvidenceUrls: 'Liens utiles, optionnel, un lien par ligne',
    evidenceHelp:
      'Cinq liens maximum, en http:// ou https:// uniquement. Le lien doit rester accessible à l\'équipe ColiTrip et se rapporter au litige. L\'envoi de fichiers n\'est pas encore disponible.',
    whenToOpenTitle: 'Quand ouvrir un litige ?',
    whenToOpen1:
      'Le colis n\'a pas été livré, est arrivé endommagé ou ne correspond pas.',
    whenToOpen2:
      'L\'autre partie ne s\'est pas présentée ou ne répond plus depuis la réservation.',
    whenToOpen3:
      'Un problème de paiement empêche la réservation d\'aboutir normalement.',
    whenToOpenNote:
      'Un seul litige peut être ouvert à la fois par réservation. L\'équipe ColiTrip examinera le dossier avant toute décision financière.',
    backToBookings: 'Retour aux réservations',
    btnSubmitting: 'Envoi en cours...',
    btnSubmit: 'Ouvrir le litige',
    errorNoBooking: 'Veuillez sélectionner une réservation.',
    errorMessageTooShort:
      'Veuillez expliquer le litige avec au moins 10 caractères.',
    errorTooManyEvidence: 'Cinq liens maximum.',
    errorInvalidEvidence:
      'Chaque lien doit commencer par http:// ou https:// et faire moins de 500 caractères.',
    errorLoadBookings: 'Impossible de charger vos réservations.',
    errorOpenDispute: 'Impossible d\'ouvrir ce litige.',
    successMessage:
      'Litige ouvert. L\'équipe ColiTrip examinera votre dossier avant toute décision.',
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
  },
  en: {
    navSubtitle: 'Open a dispute',
    eyebrow: 'NEW DISPUTE',
    h1: 'Open a dispute case.',
    heroDesc:
      'Clearly describe the issue. The case will be linked to the booking and visible to the ColiTrip team.',
    cardBookingLabel: 'Booking',
    cardBookingSelected: 'Selected',
    cardBookingToChoose: 'To choose',
    cardBookingDesc: 'A dispute must always be linked to an existing booking.',
    labelBookingConcerned: 'Booking concerned',
    placeholderBooking: 'Choose a booking',
    labelSelectedBooking: 'Selected booking',
    bookingStatusPrefix: 'Status: ',
    bookingPaymentPrefix: 'Payment: ',
    labelReason: 'Dispute reason',
    labelMessage: 'Problem description',
    placeholderMessage:
      'Explain what happened with as much useful detail as possible.',
    labelEvidenceUrls: 'Useful links, optional, one link per line',
    evidenceHelp:
      'Five links maximum, http:// or https:// only. The link must stay reachable for the ColiTrip team and be relevant to the dispute. File upload is not available yet.',
    whenToOpenTitle: 'When should you open a dispute?',
    whenToOpen1:
      'The parcel was not delivered, arrived damaged, or does not match.',
    whenToOpen2:
      'The other party did not show up or stopped answering after the booking.',
    whenToOpen3: 'A payment issue prevents the booking from completing.',
    whenToOpenNote:
      'Only one dispute can be open per booking at a time. The ColiTrip team will review the case before any financial decision.',
    backToBookings: 'Back to bookings',
    btnSubmitting: 'Submitting...',
    btnSubmit: 'Open dispute',
    errorNoBooking: 'Please select a booking.',
    errorMessageTooShort:
      'Please describe the dispute with at least 10 characters.',
    errorTooManyEvidence: 'Five links maximum.',
    errorInvalidEvidence:
      'Each link must start with http:// or https:// and be shorter than 500 characters.',
    errorLoadBookings: 'Unable to load your bookings.',
    errorOpenDispute: 'Unable to open this dispute.',
    successMessage:
      'Dispute opened. The ColiTrip team will review your case before any decision.',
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
  },
};

type NewDisputeT = (typeof newDisputeText)['fr'];

function getReasonOptions(t: NewDisputeT): { value: DisputeReason; label: string }[] {
  return [
    { value: 'parcel_not_delivered', label: t.reasonParcelNotDelivered },
    { value: 'damaged_parcel', label: t.reasonDamagedParcel },
    { value: 'wrong_item', label: t.reasonWrongItem },
    { value: 'payment_issue', label: t.reasonPaymentIssue },
    { value: 'traveler_no_show', label: t.reasonTravelerNoShow },
    { value: 'sender_no_show', label: t.reasonSenderNoShow },
    { value: 'prohibited_item', label: t.reasonProhibitedItem },
    { value: 'late_delivery', label: t.reasonLateDelivery },
    { value: 'lost_parcel', label: t.reasonLostParcel },
    { value: 'other', label: t.reasonOther },
  ];
}

function translateBookingStatus(status?: string, language: 'fr' | 'en' = 'fr') {
  if (!status) return '—';
  if (language === 'en') return status;
  const map: Record<string, string> = {
    delivered: 'livré',
    pending: 'en attente',
    cancelled: 'annulé',
    confirmed: 'confirmé',
    accepted: 'accepté',
    rejected: 'rejeté',
    completed: 'terminé',
    in_transit: 'en transit',
  };
  return map[status] ?? status;
}

function translatePaymentStatus(status?: string, language: 'fr' | 'en' = 'fr') {
  if (!status) return '—';
  if (language === 'en') return status;
  const map: Record<string, string> = {
    paid: 'payé',
    unpaid: 'non payé',
    pending: 'en attente',
    refunded: 'remboursé',
    partial_refund: 'remboursement partiel',
    failed: 'échoué',
    cancelled: 'annulé',
  };
  return map[status] ?? status;
}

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

const MAX_EVIDENCE_URLS = 5;
const MAX_EVIDENCE_URL_LENGTH = 500;

/** Le backend n'accepte que http/https : on refuse le reste avant l'envoi. */
function isAcceptableEvidenceUrl(url: string) {
  if (url.length > MAX_EVIDENCE_URL_LENGTH) return false;

  try {
    const parsed = new URL(url);

    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function getBookingLabel(booking: BookingItem) {
  const title = booking.parcel?.title ?? `Booking ${booking.id}`;
  const departure =
    booking.trip?.departureCity ?? booking.parcel?.departureCity ?? '—';
  const arrival = booking.trip?.arrivalCity ?? booking.parcel?.arrivalCity ?? '—';

  return `${title} · ${departure} → ${arrival}`;
}

function NewDisputePageContent() {
  const searchParams = useSearchParams();
  const bookingIdFromUrl = searchParams.get('bookingId') ?? '';
  const { language } = useLanguage();
  const t = newDisputeText[language];

  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [bookingId, setBookingId] = useState(bookingIdFromUrl);
  const [reason, setReason] = useState<DisputeReason>('damaged_parcel');
  const [message, setMessage] = useState('');
  const [evidenceText, setEvidenceText] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const reasonOptions = useMemo(() => getReasonOptions(t), [t]);

  const selectedBooking = useMemo(() => {
    return bookings.find((item) => item.id === bookingId);
  }, [bookings, bookingId]);

  const displayError =
    error === 'load_bookings_error' ? t.errorLoadBookings : error;

  useEffect(() => {
    async function loadBookings() {
      const token = getUserToken();

      if (!token) {
        window.location.href = '/login';
        return;
      }

      setLoading(true);
      setError('');

      try {
        const data = await apiJson<unknown>('/bookings', {
          method: 'GET',
          token,
        });

        const loadedBookings = normalizeList<BookingItem>(data);
        setBookings(loadedBookings);

        if (!bookingIdFromUrl && loadedBookings[0]?.id) {
          setBookingId(loadedBookings[0].id);
        }
      } catch {
        setError('load_bookings_error');
      } finally {
        setLoading(false);
      }
    }

    loadBookings();
  }, [bookingIdFromUrl]);

  async function submitDispute(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const token = getUserToken();

    if (!token) {
      window.location.href = '/login';
      return;
    }

    if (!bookingId) {
      setError(t.errorNoBooking);
      return;
    }

    if (message.trim().length < 10) {
      setError(t.errorMessageTooShort);
      return;
    }

    const evidenceUrls = evidenceText
      .split('\n')
      .map((item) => item.trim())
      .filter(Boolean);

    if (evidenceUrls.length > MAX_EVIDENCE_URLS) {
      setError(t.errorTooManyEvidence);
      return;
    }

    if (!evidenceUrls.every(isAcceptableEvidenceUrl)) {
      setError(t.errorInvalidEvidence);
      return;
    }

    setSubmitting(true);
    setError('');
    setSuccess('');

    try {
      await apiJson('/disputes', {
        method: 'POST',
        token,
        body: {
          bookingId,
          reason,
          message: message.trim(),
          evidenceUrls,
        },
      });

      setSuccess(t.successMessage);
      window.dispatchEvent(new Event('coligo-notifications-updated'));

      setTimeout(() => {
        window.location.href = '/disputes';
      }, 700);
    } catch (err) {
      setError(getFriendlyApiErrorMessage(err, t.errorOpenDispute));
    } finally {
      setSubmitting(false);
    }
  }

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
          <span>{t.cardBookingLabel}</span>
          <strong>{bookingId ? t.cardBookingSelected : t.cardBookingToChoose}</strong>
          <p>{t.cardBookingDesc}</p>
        </div>
      </section>

      <section className="dispute-form-section">
        <aside className="dispute-guidance-card">
          <strong>{t.whenToOpenTitle}</strong>

          <ul>
            <li>{t.whenToOpen1}</li>
            <li>{t.whenToOpen2}</li>
            <li>{t.whenToOpen3}</li>
          </ul>

          <p>{t.whenToOpenNote}</p>
        </aside>

        <form className="dispute-form-card" onSubmit={submitDispute}>
          <div className="form-group">
            <label htmlFor="bookingId">{t.labelBookingConcerned}</label>

            <select
              id="bookingId"
              value={bookingId}
              onChange={(event) => setBookingId(event.target.value)}
              disabled={loading || submitting}
            >
              <option value="">{t.placeholderBooking}</option>

              {bookings.map((booking) => (
                <option value={booking.id} key={booking.id}>
                  {getBookingLabel(booking)}
                </option>
              ))}
            </select>
          </div>

          {selectedBooking ? (
            <div className="selected-booking-summary">
              <span>{t.labelSelectedBooking}</span>
              <strong>{getBookingLabel(selectedBooking)}</strong>
              <p>
                {t.bookingStatusPrefix}{translateBookingStatus(selectedBooking.status, language)} · {t.bookingPaymentPrefix}
                {translatePaymentStatus(selectedBooking.paymentStatus, language)}
              </p>
            </div>
          ) : null}

          <div className="form-group">
            <label htmlFor="reason">{t.labelReason}</label>

            <select
              id="reason"
              value={reason}
              onChange={(event) => setReason(event.target.value as DisputeReason)}
              disabled={submitting}
            >
              {reasonOptions.map((option) => (
                <option value={option.value} key={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="message">{t.labelMessage}</label>

            <textarea
              id="message"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder={t.placeholderMessage}
              disabled={submitting}
              rows={7}
            />
          </div>

          <div className="form-group">
            <label htmlFor="evidenceUrls">{t.labelEvidenceUrls}</label>

            <textarea
              id="evidenceUrls"
              value={evidenceText}
              onChange={(event) => setEvidenceText(event.target.value)}
              placeholder="https://..."
              disabled={submitting}
              rows={4}
            />

            <small className="dispute-field-help">{t.evidenceHelp}</small>
          </div>

          {displayError ? <p className="form-error">{displayError}</p> : null}
          {success ? <p className="form-success">{success}</p> : null}

          <div className="dispute-form-actions">
            <Link href="/bookings" className="btn secondary">
              {t.backToBookings}
            </Link>

            <button
              type="submit"
              className="btn primary"
              disabled={loading || submitting || !bookingId}
            >
              {submitting ? t.btnSubmitting : t.btnSubmit}
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}

export default function NewDisputePage() {
  return (
    <Suspense
      fallback={
        <main className="account-page disputes-page">
          <div className="account-loading">Chargement...</div>
        </main>
      }
    >
      <NewDisputePageContent />
    </Suspense>
  );
}
