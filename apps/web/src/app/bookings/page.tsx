'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  apiJson,
  getActionBlockedFromError,
  getFriendlyApiErrorMessage,
  getUserProfile,
  getUserToken,
  resolveStoredFrontendRole,
  type ActionBlockedInfo,
  type AuthUser,
} from '../../lib/api';
import ActionBlockedCard from '../components/ActionBlockedCard';
import ActionFeedback from '../components/ActionFeedback';
import ConfirmActionModal from '../components/ConfirmActionModal';
import AppNavbar from '../components/AppNavbar';

type Language = 'fr' | 'en';

type BookingStatusValue =
  | 'pending'
  | 'accepted'
  | 'picked_up'
  | 'in_transit'
  | 'delivered'
  | 'cancelled'
  | 'disputed'
  | string;

type BookingPaymentStatusValue =
  | 'unpaid'
  | 'pending'
  | 'paid'
  | 'released'
  | 'refunded'
  | 'failed'
  | string;

type Person = {
  id?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
};

type ParcelItem = {
  id?: string;
  title?: string;
  category?: string;
  description?: string;
  weightKg?: number;
  declaredValueLocal?: number;
  declaredValueCurrency?: string;
  departureCountry?: string;
  departureCity?: string;
  arrivalCountry?: string;
  arrivalCity?: string;
};

type TripItem = {
  id?: string;
  departureCountry?: string;
  departureCity?: string;
  arrivalCountry?: string;
  arrivalCity?: string;
  departureDate?: string;
  arrivalDate?: string;
  availableWeightKg?: number;
};

type BookingItem = {
  id: string;
  parcelId?: string;
  tripId?: string;
  senderId?: string;
  travelerId?: string;
  status?: BookingStatusValue;
  paymentStatus?: BookingPaymentStatusValue;
  pickupCode?: string;
  deliveryCode?: string;
  pickupConfirmedAt?: string;
  deliveryConfirmedAt?: string;
  currency?: string;
  priceLocal?: number;
  priceUsd?: number;
  createdAt?: string;
  updatedAt?: string;
  parcel?: ParcelItem;
  trip?: TripItem;
  sender?: Person;
  traveler?: Person;
};

type BookingAction = {
  label: string;
  nextStatus: BookingStatusValue;
  variant: 'primary' | 'secondary' | 'danger';
};

type CodeInputs = Record<
  string,
  {
    pickupCode: string;
    deliveryCode: string;
  }
>;

type ReviewItem = {
  id: string;
  bookingId?: string;
  reviewerId?: string;
  targetUserId?: string;
  type?: string;
  rating?: number;
  comment?: string;
  createdAt?: string;
};

type ReviewInputs = Record<
  string,
  {
    rating: string;
    comment: string;
  }
>;

function getSavedLanguage(): Language {
  if (typeof window === 'undefined') return 'fr';

  const saved = window.localStorage.getItem('coligo-language');

  return saved === 'en' ? 'en' : 'fr';
}

function normalizeList<T>(data: unknown): T[] {
  if (Array.isArray(data)) {
    return data as T[];
  }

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

function normalizeObject<T>(data: unknown): T | null {
  if (!data || typeof data !== 'object') {
    return null;
  }

  if ('data' in data && typeof (data as { data: unknown }).data === 'object') {
    return (data as { data: T }).data;
  }

  return data as T;
}

function formatMoney(
  value?: number,
  currency?: string,
  language: Language = 'fr',
) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '—';
  }

  const locale = language === 'en' ? 'en-US' : 'fr-FR';
  const code = currency ?? 'USD';

  return `${value.toLocaleString(locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} ${code}`;
}

function formatDate(value?: string, language: Language = 'fr') {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString(language === 'en' ? 'en-CA' : 'fr-CA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatDateTime(value?: string, language: Language = 'fr') {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString(language === 'en' ? 'en-CA' : 'fr-CA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getPersonName(person?: Person) {
  const fullName = `${person?.firstName ?? ''} ${person?.lastName ?? ''}`.trim();

  return fullName || person?.email || '—';
}

function getRoute(parcel?: ParcelItem, trip?: TripItem) {
  const departure =
    trip?.departureCity ??
    parcel?.departureCity ??
    trip?.departureCountry ??
    parcel?.departureCountry ??
    '—';

  const arrival =
    trip?.arrivalCity ??
    parcel?.arrivalCity ??
    trip?.arrivalCountry ??
    parcel?.arrivalCountry ??
    '—';

  return `${departure} → ${arrival}`;
}

function getStatusLabel(status?: string, language: Language = 'fr') {
  const value = status ?? 'pending';

  const fr: Record<string, string> = {
    pending: 'En attente',
    accepted: 'Acceptée',
    picked_up: 'Colis récupéré',
    in_transit: 'En transit',
    delivered: 'Livré',
    cancelled: 'Annulé',
    disputed: 'En dispute',
  };

  const en: Record<string, string> = {
    pending: 'Pending',
    accepted: 'Accepted',
    picked_up: 'Picked up',
    in_transit: 'In transit',
    delivered: 'Delivered',
    cancelled: 'Cancelled',
    disputed: 'Disputed',
  };

  return language === 'en' ? en[value] ?? value : fr[value] ?? value;
}

function getPaymentLabel(status?: string, language: Language = 'fr') {
  const value = status ?? 'pending';

  const fr: Record<string, string> = {
    unpaid: 'Non payé',
    pending: 'Paiement en attente',
    paid: 'Payé',
    released: 'Libéré',
    refunded: 'Remboursé',
    failed: 'Paiement échoué',
  };

  const en: Record<string, string> = {
    unpaid: 'Unpaid',
    pending: 'Payment pending',
    paid: 'Paid',
    released: 'Released',
    refunded: 'Refunded',
    failed: 'Failed',
  };

  return language === 'en' ? en[value] ?? value : fr[value] ?? value;
}

function getPaymentBadgeClass(status?: string) {
  const value = (status ?? 'pending').toLowerCase();

  if (value === 'paid') {
    return 'payment-paid';
  }

  if (value === 'released') {
    return 'payment-released';
  }

  if (value === 'refunded') {
    return 'payment-refunded';
  }

  if (value === 'failed') {
    return 'payment-failed';
  }

  return 'payment-pending';
}

function getBookingStatusToneClass(status: string | undefined) {
  const normalized = (status ?? '').toLowerCase();

  if (['delivered', 'completed'].includes(normalized)) return 'booking-status-done';
  if (['cancelled', 'rejected', 'refunded'].includes(normalized)) return 'booking-status-muted';
  if (['disputed', 'dispute', 'issue'].includes(normalized)) return 'booking-status-dispute';
  if (
    ['accepted', 'confirmed', 'paid', 'active', 'in_progress', 'picked_up', 'in_transit'].includes(normalized)
  ) {
    return 'booking-status-active';
  }

  return 'booking-status-pending';
}

function getBookingFee(booking: BookingItem) {
  return booking.priceLocal ?? booking.priceUsd;
}

function getBookingCurrency(booking: BookingItem) {
  return booking.currency ?? 'USD';
}

function getParcelCategoryLabel(category?: string, language: Language = 'fr') {
  const normalized = (category ?? '').toLowerCase();

  const fr: Record<string, string> = {
    documents: 'Documents',
    clothes: 'Vêtements',
    clothing: 'Vêtements',
    electronics: 'Électronique',
    small_electronics: 'Petit électronique',
    personal_products: 'Produits personnels',
    'produits personnels': 'Produits personnels',
    accessories: 'Accessoires',
    accessoires: 'Accessoires',
    'petit électronique': 'Petit électronique',
    'petit electronique': 'Petit électronique',
    food: 'Alimentaire',
    medicine: 'Médicaments',
    other: 'Autre',
  };

  const en: Record<string, string> = {
    documents: 'Documents',
    clothes: 'Clothing',
    clothing: 'Clothing',
    vêtements: 'Clothing',
    vetements: 'Clothing',
    electronics: 'Electronics',
    électronique: 'Electronics',
    electronique: 'Electronics',
    small_electronics: 'Small electronics',
    personal_products: 'Personal products',
    'produits personnels': 'Personal products',
    accessories: 'Accessories',
    accessoires: 'Accessories',
    'petit électronique': 'Small electronics',
    'petit electronique': 'Small electronics',
    food: 'Food',
    alimentaire: 'Food',
    medicine: 'Medicine',
    médicaments: 'Medicine',
    medicaments: 'Medicine',
    other: 'Other',
    autre: 'Other',
  };

  if (!category) {
    return language === 'en' ? 'Parcel' : 'Colis';
  }

  return language === 'en'
    ? en[normalized] ?? category
    : fr[normalized] ?? category;
}

function getBookingCardTitle(booking: BookingItem, language: Language) {
  return getParcelCategoryLabel(booking.parcel?.category, language);
}

function getBookingParcelTitle(booking: BookingItem, language: Language) {
  return (
    booking.parcel?.title ??
    (language === 'en' ? 'Untitled parcel' : 'Colis sans titre')
  );
}

function getBookingWeight(booking: BookingItem) {
  if (typeof booking.parcel?.weightKg === 'number') {
    return `${booking.parcel.weightKg} kg`;
  }

  return '—';
}

function belongsToUser(booking: BookingItem, user: AuthUser | null) {
  if (!user?.id) return false;

  return booking.senderId === user.id || booking.travelerId === user.id;
}

function isSender(booking: BookingItem, user: AuthUser | null) {
  if (!user?.id || resolveStoredFrontendRole(user, getUserToken()) !== 'sender') return false;

  return booking.senderId === user.id;
}

function isTraveler(booking: BookingItem, user: AuthUser | null) {
  if (!user?.id || resolveStoredFrontendRole(user, getUserToken()) !== 'traveler') return false;

  return booking.travelerId === user.id;
}

function isPaymentPaid(booking: BookingItem) {
  return booking.paymentStatus === 'paid';
}

function isTerminalStatus(status?: string) {
  return ['delivered', 'cancelled', 'disputed'].includes(
    (status ?? '').toLowerCase(),
  );
}

function canConfirmPickup(booking: BookingItem, user: AuthUser | null) {
  const status = (booking.status ?? 'pending').toLowerCase();

  return (
    isTraveler(booking, user) &&
    isPaymentPaid(booking) &&
    status === 'accepted' &&
    !booking.pickupConfirmedAt
  );
}

function canMoveToTransit(booking: BookingItem, user: AuthUser | null) {
  const status = (booking.status ?? 'pending').toLowerCase();

  return isTraveler(booking, user) && isPaymentPaid(booking) && status === 'picked_up';
}

function canConfirmDelivery(booking: BookingItem, user: AuthUser | null) {
  const status = (booking.status ?? 'pending').toLowerCase();

  return (
    isTraveler(booking, user) &&
    isPaymentPaid(booking) &&
    status === 'in_transit' &&
    !booking.deliveryConfirmedAt
  );
}

function getPrimaryBookingAction(
  booking: BookingItem,
  user: AuthUser | null,
  language: Language,
): BookingAction | null {
  const status = (booking.status ?? 'pending').toLowerCase();
  const userIsTraveler = isTraveler(booking, user);

  if (!userIsTraveler) {
    return null;
  }

  if (status === 'pending') {
    return {
      label: language === 'en' ? 'Accept booking' : 'Accepter la réservation',
      nextStatus: 'accepted',
      variant: 'primary',
    };
  }

  if (canMoveToTransit(booking, user)) {
    return {
      label: language === 'en' ? 'Mark in transit' : 'Marquer en transit',
      nextStatus: 'in_transit',
      variant: 'primary',
    };
  }

  return null;
}

function getSecondaryBookingActions(
  booking: BookingItem,
  user: AuthUser | null,
  language: Language,
): BookingAction[] {
  const status = (booking.status ?? 'pending').toLowerCase();
  const canAct = isSender(booking, user) || isTraveler(booking, user);

  if (!canAct || isTerminalStatus(status)) {
    return [];
  }

  const actions: BookingAction[] = [];

  const paymentStatus = (booking.paymentStatus ?? 'pending').toLowerCase();

  if (
    (status === 'pending' || status === 'accepted') &&
    paymentStatus !== 'paid'
  ) {
    actions.push({
      label: language === 'en' ? 'Cancel' : 'Annuler',
      nextStatus: 'cancelled',
      variant: 'secondary',
    });
  }

  return actions;
}

function canPayWithStripe(booking: BookingItem, user: AuthUser | null) {
  const paymentStatus = (booking.paymentStatus ?? 'pending').toLowerCase();
  const status = (booking.status ?? 'pending').toLowerCase();

  return (
    isSender(booking, user) &&
    status === 'accepted' &&
    !['paid', 'released', 'refunded'].includes(paymentStatus)
  );
}

function canCancelWithRefund(booking: BookingItem, user: AuthUser | null) {
  const status = (booking.status ?? 'pending').toLowerCase();
  const paymentStatus = (booking.paymentStatus ?? 'pending').toLowerCase();
  const canAct = isSender(booking, user) || isTraveler(booking, user);

  return (
    canAct &&
    paymentStatus === 'paid' &&
    ['pending', 'accepted'].includes(status)
  );
}

function canOpenDispute(booking: BookingItem, user: AuthUser | null) {
  const status = (booking.status ?? 'pending').toLowerCase();
  const paymentStatus = (booking.paymentStatus ?? 'unpaid').toLowerCase();
  const canAct = isSender(booking, user) || isTraveler(booking, user);

  if (!canAct || ['cancelled', 'disputed'].includes(status)) {
    return false;
  }

  // Le backend refuse un litige sur une réservation en attente non payée :
  // on n'affiche pas un bouton qui échouerait.
  return status !== 'pending' || paymentStatus === 'paid';
}

function canMessageBooking(booking: BookingItem, user: AuthUser | null) {
  const status = (booking.status ?? 'pending').toLowerCase();
  const canAct = isSender(booking, user) || isTraveler(booking, user);

  return canAct && status !== 'cancelled';
}


function getExistingReviewForBooking(
  reviews: ReviewItem[],
  booking: BookingItem,
  user: AuthUser | null,
) {
  if (!user?.id) return undefined;

  return reviews.find((review) => {
    return review.bookingId === booking.id && review.reviewerId === user.id;
  });
}

function canReviewBooking(
  booking: BookingItem,
  user: AuthUser | null,
  existingReview?: ReviewItem,
) {
  if (!user?.id || !resolveStoredFrontendRole(user, getUserToken())) return false;

  const status = (booking.status ?? 'pending').toLowerCase();
  const paymentStatus = (booking.paymentStatus ?? 'pending').toLowerCase();
  const isBookingActor = booking.senderId === user.id || booking.travelerId === user.id;

  return (
    isBookingActor &&
    !existingReview &&
    status === 'delivered' &&
    ['paid', 'released'].includes(paymentStatus)
  );
}

function getReviewTargetName(booking: BookingItem, user: AuthUser | null, language: Language) {
  const fallback = language === 'en' ? 'this user' : 'cet utilisateur';

  if (!user?.id) return fallback;

  if (booking.senderId === user.id) {
    return getPersonName(booking.traveler);
  }

  if (booking.travelerId === user.id) {
    return getPersonName(booking.sender);
  }

  return fallback;
}

function getPaymentNotice(
  booking: BookingItem,
  user: AuthUser | null,
  language: Language,
) {
  const status = (booking.status ?? 'pending').toLowerCase();

  if (isPaymentPaid(booking)) {
    return '';
  }

  if (status !== 'pending') {
    return '';
  }

  if (isSender(booking, user)) {
    return language === 'en'
      ? 'The secure Stripe payment flow must be completed before delivery can progress.'
      : 'Le paiement Stripe sécurisé doit être complété avant la progression de la livraison.';
  }

  if (isTraveler(booking, user)) {
    return language === 'en'
      ? 'This booking is waiting for sender payment before you can continue the delivery steps.'
      : 'Cette réservation attend le paiement de l’expéditeur avant de poursuivre les étapes de livraison.';
  }

  return '';
}

function getSuccessMessage(nextStatus: BookingStatusValue, language: Language) {
  const fr: Record<string, string> = {
    accepted: 'Réservation acceptée.',
    picked_up: 'Code de récupération validé. Le colis est marqué comme récupéré.',
    in_transit: 'Le colis est marqué comme en transit.',
    delivered: 'Code de livraison validé. Le colis est marqué comme livré.',
    cancelled: 'Réservation annulée.',
    disputed: 'Litige ouvert.',
  };

  const en: Record<string, string> = {
    accepted: 'Booking accepted.',
    picked_up: 'Pickup code confirmed. Parcel marked as picked up.',
    in_transit: 'Parcel marked in transit.',
    delivered: 'Delivery code confirmed. Parcel marked as delivered.',
    cancelled: 'Booking cancelled.',
    disputed: 'Dispute opened.',
  };

  return language === 'en'
    ? en[nextStatus] ?? 'Booking updated.'
    : fr[nextStatus] ?? 'Réservation mise à jour.';
}

function renderRatingStars(rating: number | undefined) {
  const safeRating = Math.max(0, Math.min(5, Math.round(Number(rating ?? 0))));

  return (
    <span
      className="booking-review-stars"
      aria-label={`${safeRating} sur 5`}
      title={`${safeRating} / 5`}
    >
      {Array.from({ length: 5 }).map((_, index) => (
        <span
          key={index}
          aria-hidden="true"
          className={
            index < safeRating
              ? 'booking-review-star filled'
              : 'booking-review-star'
          }
        >
          ★
        </span>
      ))}
    </span>
  );
}

export default function BookingsPage() {
  const [language, setLanguage] = useState<Language>('fr');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [codeInputs, setCodeInputs] = useState<CodeInputs>({});
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [reviewInputs, setReviewInputs] = useState<ReviewInputs>({});
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [blocked, setBlocked] = useState<ActionBlockedInfo | null>(null);

  const [confirmation, setConfirmation] = useState<{
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    tone?: 'default' | 'danger' | 'success';
    resolve: (confirmed: boolean) => void;
  } | null>(null);

  function askForConfirmation(input: {
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    tone?: 'default' | 'danger' | 'success';
  }) {
    return new Promise<boolean>((resolve) => {
      setConfirmation({
        ...input,
        resolve,
      });
    });
  }

  function closeConfirmation(confirmed: boolean) {
    if (!confirmation) return;

    confirmation.resolve(confirmed);
    setConfirmation(null);
  }


  const userBookings = useMemo(() => {
    return bookings.filter((booking) => belongsToUser(booking, user));
  }, [bookings, user]);

  function clearFeedback() {
    setError('');
    setSuccess('');
    setBlocked(null);
  }

  function handlePageError(err: unknown, fallback: string) {
    const blockedInfo = getActionBlockedFromError(err);

    if (blockedInfo) {
      setBlocked(blockedInfo);
      setError('');
      return;
    }

    setError(getFriendlyApiErrorMessage(err, fallback));
  }

  useEffect(() => {
    async function loadBookings() {
      const currentToken = getUserToken();
      const profile = getUserProfile();
      const currentLanguage = getSavedLanguage();

      setLanguage(currentLanguage);

      if (!currentToken) {
        window.location.href = '/login';
        return;
      }

      setUser(profile);
      setLoading(true);
      clearFeedback();

      try {
        const data = await apiJson<unknown>('/bookings', {
          method: 'GET',
          token: currentToken,
        });

        const loadedBookings = normalizeList<BookingItem>(data);
        setBookings(loadedBookings);

        const givenReviewsData = await apiJson<unknown>('/reviews/me/given', {
          method: 'GET',
          token: currentToken,
        });

        setReviews(normalizeList<ReviewItem>(givenReviewsData));

        const searchParams = new URLSearchParams(window.location.search);
        const paymentResult = searchParams.get('payment');
        const sessionId = searchParams.get('session_id');

        if (paymentResult === 'success' && sessionId) {
          try {
            await apiJson('/payments/confirm-checkout-session', {
              method: 'POST',
              token: currentToken,
              body: {
                sessionId,
              },
            });

            const refreshedData = await apiJson<unknown>('/bookings', {
              method: 'GET',
              token: currentToken,
            });

            setBookings(normalizeList<BookingItem>(refreshedData));

            setSuccess(
              currentLanguage === 'en'
                ? 'Stripe payment confirmed.'
                : 'Paiement Stripe confirmé.',
            );

            window.history.replaceState(null, '', '/bookings');
          } catch (confirmErr) {
            handlePageError(
              confirmErr,
              currentLanguage === 'en'
                ? 'Unable to confirm Stripe payment.'
                : 'Impossible de confirmer le paiement Stripe.',
            );
          }
        }

        if (paymentResult === 'cancelled') {
          setError(
            currentLanguage === 'en'
              ? 'Stripe payment was cancelled.'
              : 'Le paiement Stripe a été annulé.',
          );

          window.history.replaceState(null, '', '/bookings');
        }
      } catch (err) {
        handlePageError(
          err,
          currentLanguage === 'en'
            ? 'Unable to load bookings.'
            : 'Impossible de charger les réservations.',
        );
      } finally {
        setLoading(false);
      }
    }

    loadBookings();
  }, []);

  function updateBookingInState(updatedBooking: BookingItem | null) {
    if (!updatedBooking?.id) {
      return;
    }

    setBookings((current) =>
      current.map((item) => {
        if (item.id !== updatedBooking.id) {
          return item;
        }

        return {
          ...item,
          ...updatedBooking,
          parcel: updatedBooking.parcel ?? item.parcel,
          trip: updatedBooking.trip ?? item.trip,
          sender: updatedBooking.sender ?? item.sender,
          traveler: updatedBooking.traveler ?? item.traveler,
        };
      }),
    );
  }

  function updateCodeInput(
    bookingId: string,
    key: 'pickupCode' | 'deliveryCode',
    value: string,
  ) {
    setCodeInputs((current) => ({
      ...current,
      [bookingId]: {
        pickupCode: current[bookingId]?.pickupCode ?? '',
        deliveryCode: current[bookingId]?.deliveryCode ?? '',
        [key]: value,
      },
    }));
  }

  function updateReviewInput(
    bookingId: string,
    key: 'rating' | 'comment',
    value: string,
  ) {
    setReviewInputs((current) => ({
      ...current,
      [bookingId]: {
        rating: current[bookingId]?.rating ?? '5',
        comment: current[bookingId]?.comment ?? '',
        [key]: value,
      },
    }));
  }

  async function submitReview(booking: BookingItem) {
    const currentToken = getUserToken();

    if (!currentToken) {
      window.location.href = '/login';
      return;
    }

    const input = reviewInputs[booking.id] ?? {
      rating: '5',
      comment: '',
    };

    const rating = Number(input.rating);

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      setError(
        language === 'en'
          ? 'Rating must be between 1 and 5.'
          : 'La note doit être entre 1 et 5.',
      );
      return;
    }

    setActionLoadingId(booking.id);
    clearFeedback();

    try {
      const createdReview = await apiJson<ReviewItem>('/reviews', {
        method: 'POST',
        token: currentToken,
        body: {
          bookingId: booking.id,
          rating,
          comment: input.comment.trim() || undefined,
        },
      });

      setReviews((current) => [createdReview, ...current]);

      setReviewInputs((current) => ({
        ...current,
        [booking.id]: {
          rating: '5',
          comment: '',
        },
      }));

      setSuccess(
        language === 'en'
          ? 'Review submitted successfully.'
          : 'Avis envoyé avec succès.',
      );

      window.dispatchEvent(new Event('coligo-notifications-updated'));
    } catch (err) {
      handlePageError(
        err,
        language === 'en'
          ? 'Unable to submit this review.'
          : 'Impossible d’envoyer cet avis.',
      );
    } finally {
      setActionLoadingId('');
    }
  }

  async function updateBookingStatus(
    booking: BookingItem,
    nextStatus: BookingStatusValue,
  ) {
    const currentToken = getUserToken();

    if (!currentToken) {
      window.location.href = '/login';
      return;
    }

    const confirmed = await askForConfirmation({
      title: language === 'en' ? 'Confirm booking update?' : 'Confirmer la mise à jour ?',
      message:
        language === 'en'
          ? 'This action will update the booking status and notify the affected users when applicable.'
          : 'Cette action mettra à jour le statut de la réservation et notifiera les utilisateurs concernés si nécessaire.',
      confirmLabel: language === 'en' ? 'Confirm' : 'Confirmer',
      cancelLabel: language === 'en' ? 'Cancel' : 'Annuler',
      tone: nextStatus === 'cancelled' ? 'danger' : 'default',
    });

    if (!confirmed) return;

    setActionLoadingId(booking.id);
    clearFeedback();

    try {
      const data = await apiJson<unknown>(`/bookings/${booking.id}`, {
        method: 'PATCH',
        token: currentToken,
        body: {
          status: nextStatus,
        },
      });

      const updatedBooking = normalizeObject<BookingItem>(data);

      updateBookingInState(updatedBooking);

      setSuccess(getSuccessMessage(nextStatus, language));
    } catch (err) {
      handlePageError(
        err,
        language === 'en'
          ? 'Unable to update this booking.'
          : 'Impossible de mettre à jour cette réservation.',
      );
    } finally {
      setActionLoadingId('');
    }
  }

  async function confirmPickupWithCode(booking: BookingItem) {
    const currentToken = getUserToken();

    if (!currentToken) {
      window.location.href = '/login';
      return;
    }

    const code = codeInputs[booking.id]?.pickupCode?.trim() ?? '';

    if (!code) {
      setError(
        language === 'en'
          ? 'Enter the pickup code.'
          : 'Entrez le code de récupération.',
      );
      return;
    }

    setActionLoadingId(booking.id);
    clearFeedback();

    try {
      const data = await apiJson<unknown>(
        `/bookings/${booking.id}/confirm-pickup`,
        {
          method: 'PATCH',
          token: currentToken,
          body: {
            code,
          },
        },
      );

      const updatedBooking = normalizeObject<BookingItem>(data);

      updateBookingInState(updatedBooking);

      setCodeInputs((current) => ({
        ...current,
        [booking.id]: {
          pickupCode: '',
          deliveryCode: current[booking.id]?.deliveryCode ?? '',
        },
      }));

      setSuccess(getSuccessMessage('picked_up', language));
    } catch (err) {
      handlePageError(
        err,
        language === 'en'
          ? 'Unable to confirm pickup.'
          : 'Impossible de confirmer la récupération du colis.',
      );
    } finally {
      setActionLoadingId('');
    }
  }

  async function confirmDeliveryWithCode(booking: BookingItem) {
    const currentToken = getUserToken();

    if (!currentToken) {
      window.location.href = '/login';
      return;
    }

    const code = codeInputs[booking.id]?.deliveryCode?.trim() ?? '';

    if (!code) {
      setError(
        language === 'en'
          ? 'Enter the delivery code.'
          : 'Entrez le code de livraison.',
      );
      return;
    }

    setActionLoadingId(booking.id);
    clearFeedback();

    try {
      const data = await apiJson<unknown>(
        `/bookings/${booking.id}/confirm-delivery`,
        {
          method: 'PATCH',
          token: currentToken,
          body: {
            code,
          },
        },
      );

      const updatedBooking = normalizeObject<BookingItem>(data);

      updateBookingInState(updatedBooking);

      setCodeInputs((current) => ({
        ...current,
        [booking.id]: {
          pickupCode: current[booking.id]?.pickupCode ?? '',
          deliveryCode: '',
        },
      }));

      setSuccess(getSuccessMessage('delivered', language));
    } catch (err) {
      handlePageError(
        err,
        language === 'en'
          ? 'Unable to confirm delivery.'
          : 'Impossible de confirmer la livraison.',
      );
    } finally {
      setActionLoadingId('');
    }
  }

  async function markBookingAsPaidForTest(booking: BookingItem) {
    const currentToken = getUserToken();

    if (!currentToken) {
      window.location.href = '/login';
      return;
    }

    const confirmed = await askForConfirmation({
      title:
        language === 'en'
          ? 'Mark booking as paid for testing?'
          : 'Marquer cette réservation comme payée pour test ?',
      message:
        language === 'en'
          ? 'This action is for test mode and will update the payment status manually.'
          : 'Cette action est réservée au mode test et mettra manuellement à jour le statut du paiement.',
      confirmLabel: language === 'en' ? 'Mark as paid' : 'Marquer comme payé',
      cancelLabel: language === 'en' ? 'Cancel' : 'Annuler',
      tone: 'success',
    });

    if (!confirmed) return;

    setActionLoadingId(booking.id);
    clearFeedback();

    try {
      const data = await apiJson<unknown>(`/bookings/${booking.id}`, {
        method: 'PATCH',
        token: currentToken,
        body: {
          paymentStatus: 'paid',
        },
      });

      const updatedBooking = normalizeObject<BookingItem>(data);

      updateBookingInState(updatedBooking);

      setSuccess(
        language === 'en'
          ? 'Booking marked as paid for testing.'
          : 'Réservation marquée comme payée pour test.',
      );
    } catch (err) {
      handlePageError(
        err,
        language === 'en'
          ? 'Unable to mark this booking as paid.'
          : 'Impossible de marquer cette réservation comme payée.',
      );
    } finally {
      setActionLoadingId('');
    }
  }

  async function payBookingWithStripe(booking: BookingItem) {
    const currentToken = getUserToken();

    if (!currentToken) {
      window.location.href = '/login';
      return;
    }

    const confirmed = await askForConfirmation({
      title:
        language === 'en'
          ? 'Continue to Stripe payment?'
          : 'Continuer vers le paiement Stripe ?',
      message:
        language === 'en'
          ? 'You will be redirected to Stripe Checkout to complete this payment securely.'
          : 'Vous serez redirigé vers Stripe Checkout pour finaliser ce paiement de manière sécurisée.',
      confirmLabel: language === 'en' ? 'Continue to Stripe' : 'Continuer vers Stripe',
      cancelLabel: language === 'en' ? 'Cancel' : 'Annuler',
      tone: 'success',
    });

    if (!confirmed) return;

    setActionLoadingId(booking.id);
    clearFeedback();

    try {
      const data = await apiJson<{
        checkout?: {
          url?: string;
          sessionId?: string;
        };
        payment?: unknown;
        message?: string;
      }>('/payments/create-checkout-session', {
        method: 'POST',
        token: currentToken,
        body: {
          bookingId: booking.id,
        },
      });

      const checkoutUrl = data.checkout?.url;

      if (!checkoutUrl) {
        throw new Error(
          language === 'en'
            ? 'Stripe did not return a payment URL.'
            : 'Stripe n’a pas retourné d’URL de paiement.',
        );
      }

      window.location.href = checkoutUrl;
    } catch (err) {
      handlePageError(
        err,
        language === 'en'
          ? 'Unable to start Stripe payment.'
          : 'Impossible de démarrer le paiement Stripe.',
      );
    } finally {
      setActionLoadingId('');
    }
  }

  async function cancelBookingWithRefund(booking: BookingItem) {
    const currentToken = getUserToken();

    if (!currentToken) {
      window.location.href = '/login';
      return;
    }

    const confirmed = await askForConfirmation({
      title:
        language === 'en'
          ? 'Cancel and refund this booking?'
          : 'Annuler et rembourser cette réservation ?',
      message:
        language === 'en'
          ? 'This action will cancel the paid booking and initiate a refund for the sender.'
          : 'Cette action annulera la réservation payée et déclenchera le remboursement de l’expéditeur.',
      confirmLabel: language === 'en' ? 'Cancel and refund' : 'Annuler et rembourser',
      cancelLabel: language === 'en' ? 'Keep booking' : 'Garder la réservation',
      tone: 'danger',
    });

    if (!confirmed) return;

    setActionLoadingId(booking.id);
    clearFeedback();

    try {
      const data = await apiJson<unknown>(
        `/bookings/${booking.id}/cancel-with-refund`,
        {
          method: 'PATCH',
          token: currentToken,
        },
      );

      const updatedBooking = normalizeObject<BookingItem>(data);

      updateBookingInState(updatedBooking);

      setSuccess(
        language === 'en'
          ? 'Booking cancelled and refunded.'
          : 'Réservation annulée et remboursée.',
      );
    } catch (err) {
      handlePageError(
        err,
        language === 'en'
          ? 'Unable to cancel and refund this booking.'
          : 'Impossible d’annuler et rembourser cette réservation.',
      );
    } finally {
      setActionLoadingId('');
    }
  }

  return (
    <main className="account-page bookings-workflow-page" data-coligo-no-translate>
      <AppNavbar subtitle="My bookings" />

      <ConfirmActionModal
        open={Boolean(confirmation)}
        title={confirmation?.title ?? ''}
        message={confirmation?.message ?? ''}
        confirmLabel={confirmation?.confirmLabel}
        cancelLabel={confirmation?.cancelLabel}
        tone={confirmation?.tone}
        onCancel={() => closeConfirmation(false)}
        onConfirm={() => closeConfirmation(true)}
      />

      <section className="account-hero">
        <div>
          <span className="eyebrow">
            {language === 'en' ? 'BOOKINGS' : 'RÉSERVATIONS'}
          </span>

          <h1>
            {language === 'en'
              ? 'Track your bookings.'
              : 'Suivez vos réservations.'}
          </h1>

          <p>
            {language === 'en'
              ? 'View your booked parcels, traveler trip, delivery fee and delivery progress.'
              : 'Consultez vos colis réservés, le trajet associé, les frais de livraison et chaque étape de suivi.'}
          </p>
        </div>

        <div className="account-profile-card">
          <span>
            {language === 'en' ? 'Active bookings' : 'Réservations actives'}
          </span>

          <strong>{userBookings.length}</strong>

          <p>
            {language === 'en'
              ? 'Only bookings linked to your account are shown.'
              : 'Seules les réservations liées à votre compte sont affichées.'}
          </p>
        </div>
      </section>

      <section className="bookings-section">
        {loading ? (
          <div className="account-loading">
            {language === 'en'
              ? 'Loading bookings...'
              : 'Chargement des réservations...'}
          </div>
        ) : null}

        <ActionBlockedCard blocked={blocked} />

        <ActionFeedback type="error" message={error} onDismiss={() => setError('')} />
        <ActionFeedback type="success" message={success} onDismiss={() => setSuccess('')} />

        {!loading && !blocked && !error && userBookings.length === 0 ? (
          <div className="empty-state-card">
            <h2>
              {language === 'en'
                ? 'No booking yet.'
                : 'Aucune réservation pour le moment.'}
            </h2>

            <p>
              {language === 'en'
                ? 'Create a parcel, find a compatible trip, then choose the trip to create a booking.'
                : 'Publiez un colis, trouvez un trajet compatible, puis choisissez ce trajet pour créer une réservation.'}
            </p>

            <div className="empty-state-actions">
              <Link href="/parcels" className="btn primary">
                {language === 'en' ? 'View my parcels' : 'Voir mes colis'}
              </Link>

              <Link href="/parcels/new" className="btn secondary">
                {language === 'en' ? 'New parcel' : 'Nouveau colis'}
              </Link>
            </div>
          </div>
        ) : null}

        {!loading && !blocked && !error && userBookings.length > 0 ? (
          <div className="parcels-list">
            {userBookings.map((booking) => {
              const currency = getBookingCurrency(booking);
              const deliveryFee = getBookingFee(booking);
              const primaryAction = getPrimaryBookingAction(
                booking,
                user,
                language,
              );
              const secondaryActions = getSecondaryBookingActions(
                booking,
                user,
                language,
              );
              const paymentNotice = getPaymentNotice(booking, user, language);
              const isUpdating = actionLoadingId === booking.id;
              const canMarkPaidForTest = false;
              const canPayStripe = canPayWithStripe(booking, user);
              const canRefundBooking = canCancelWithRefund(booking, user);
              const canOpenBookingDispute = canOpenDispute(booking, user);
              const canMessageCurrentBooking = canMessageBooking(booking, user);
              const existingReview = getExistingReviewForBooking(reviews, booking, user);
              const canLeaveReview = canReviewBooking(booking, user, existingReview);
              const reviewInput = reviewInputs[booking.id] ?? {
                rating: '5',
                comment: '',
              };
              const showPickupProof = canConfirmPickup(booking, user);
              const showDeliveryProof = canConfirmDelivery(booking, user);
              const showCodesForSender =
                isSender(booking, user) &&
                isPaymentPaid(booking) &&
                !isTerminalStatus(booking.status);

              return (
                <article
                  className="parcel-list-card booking-as-parcel-card"
                  key={booking.id}
                >
                  <div className="booking-top-row">
                    <span
                      className={`status-pill booking-top-badge ${getBookingStatusToneClass(
                        booking.status,
                      )}`}
                    >
                      {getStatusLabel(booking.status, language)}
                    </span>

                    <span
                      className={`status-pill payment booking-top-badge ${getPaymentBadgeClass(
                        booking.paymentStatus,
                      )}`}
                    >
                      {getPaymentLabel(booking.paymentStatus, language)}
                    </span>

                    <div className="booking-inline-reference">
                      <span>{language === 'en' ? 'Reference' : 'Référence'}</span>
                      <strong>{booking.id}</strong>
                    </div>
                  </div>

                  <div className="parcel-list-main">
                    <h2>{getBookingCardTitle(booking, language)}</h2>

                    <p>{getRoute(booking.parcel, booking.trip)}</p>

                    <p className="booking-parcel-title-line">
                      {language === 'en' ? 'Parcel title' : 'Titre du colis'} :{' '}
                      {getBookingParcelTitle(booking, language)}
                    </p>
                  </div>

                  <div className="parcel-list-details booking-single-row-details">
                    <div>
                      <span>{language === 'en' ? 'Traveler' : 'Voyageur'}</span>
                      <strong>{getPersonName(booking.traveler)}</strong>
                    </div>

                    <div>
                      <span>{language === 'en' ? 'Weight' : 'Poids'}</span>
                      <strong>{getBookingWeight(booking)}</strong>
                    </div>

                    <div>
                      <span>{language === 'en' ? 'Departure' : 'Départ'}</span>
                      <strong>
                        {formatDate(booking.trip?.departureDate, language)}
                      </strong>
                    </div>

                    <div>
                      <span>{language === 'en' ? 'Arrival' : 'Arrivée'}</span>
                      <strong>
                        {formatDate(booking.trip?.arrivalDate, language)}
                      </strong>
                    </div>

                    <div>
                      <span>
                        {language === 'en'
                          ? 'Delivery fee'
                          : 'Frais de livraison'}
                      </span>
                      <strong>
                        {formatMoney(deliveryFee, currency, language)}
                      </strong>
                    </div>
                  </div>

                  {paymentNotice ? (
                    <div className="booking-payment-notice">
                      {paymentNotice}
                    </div>
                  ) : null}

                  {showCodesForSender ? (
                    <div className="booking-proof-card">
                      <div>
                        <span>
                          {language === 'en'
                            ? 'Pickup code'
                            : 'Code de récupération'}
                        </span>
                        <strong>{booking.pickupCode ?? '—'}</strong>
                        <p>
                          {language === 'en'
                            ? 'Give this code to the traveler only when handing over the parcel.'
                            : 'Donnez ce code au voyageur uniquement au moment de lui remettre le colis.'}
                        </p>
                      </div>

                      <div>
                        <span>
                          {language === 'en'
                            ? 'Delivery code'
                            : 'Code de livraison'}
                        </span>
                        <strong>{booking.deliveryCode ?? '—'}</strong>
                        <p>
                          {language === 'en'
                            ? 'Give this code to the recipient for final delivery confirmation.'
                            : 'Transmettez ce code au destinataire pour confirmer la livraison finale.'}
                        </p>
                      </div>
                    </div>
                  ) : null}

                  {booking.pickupConfirmedAt || booking.deliveryConfirmedAt ? (
                    <div className="booking-proof-history">
                      {booking.pickupConfirmedAt ? (
                        <p>
                          {language === 'en'
                            ? 'Pickup confirmed on '
                            : 'Enlèvement confirmé le '}
                          <strong>
                            {formatDateTime(
                              booking.pickupConfirmedAt,
                              language,
                            )}
                          </strong>
                        </p>
                      ) : null}

                      {booking.deliveryConfirmedAt ? (
                        <p>
                          {language === 'en'
                            ? 'Delivery confirmed on '
                            : 'Livraison confirmée le '}
                          <strong>
                            {formatDateTime(
                              booking.deliveryConfirmedAt,
                              language,
                            )}
                          </strong>
                        </p>
                      ) : null}
                    </div>
                  ) : null}

                  {(canPayStripe ||
                    canRefundBooking ||
                    canOpenBookingDispute ||
                    canMessageCurrentBooking ||
                    showPickupProof ||
                    primaryAction ||
                    showDeliveryProof ||
                    secondaryActions.length > 0 ||
                    canLeaveReview ||
                    existingReview) ? (
                    <>
                      {(canPayStripe ||
                        canRefundBooking ||
                        canOpenBookingDispute ||
                        canMessageCurrentBooking ||
                        showPickupProof ||
                        primaryAction ||
                        showDeliveryProof ||
                        secondaryActions.length > 0) ? (
                        <div className="booking-workflow-actions">
                          {(canPayStripe || showPickupProof || primaryAction || showDeliveryProof) ? (
                            <div className="booking-actions-group booking-actions-primary">
                              {canPayStripe ? (
                                <button
                                  type="button"
                                  className="btn pay pending-payment-btn"
                                  disabled={isUpdating}
                                  onClick={() => payBookingWithStripe(booking)}
                                >
                                  {isUpdating
                                    ? language === 'en'
                                      ? 'Opening payment...'
                                      : 'Ouverture du paiement...'
                                    : language === 'en'
                                      ? 'Pay delivery'
                                      : 'Payer la livraison'}
                                </button>
                              ) : null}

                              {showPickupProof ? (
                                <div className="booking-code-action">
                                  <input
                                    value={codeInputs[booking.id]?.pickupCode ?? ''}
                                    onChange={(event) =>
                                      updateCodeInput(
                                        booking.id,
                                        'pickupCode',
                                        event.target.value,
                                      )
                                    }
                                    placeholder={
                                      language === 'en'
                                        ? 'Pickup code'
                                        : 'Code de récupération'
                                    }
                                  />

                                  <button
                                    type="button"
                                    className="btn primary"
                                    disabled={isUpdating}
                                    onClick={() => confirmPickupWithCode(booking)}
                                  >
                                    {isUpdating
                                      ? language === 'en'
                                        ? 'Confirming...'
                                        : 'Confirmation...'
                                      : language === 'en'
                                        ? 'Confirm pickup'
                                        : 'Confirmer la récupération'}
                                  </button>
                                </div>
                              ) : null}

                              {primaryAction ? (
                                <button
                                  type="button"
                                  className={`btn ${primaryAction.variant}`}
                                  disabled={isUpdating}
                                  onClick={() =>
                                    updateBookingStatus(booking, primaryAction.nextStatus)
                                  }
                                >
                                  {isUpdating
                                    ? language === 'en'
                                      ? 'Updating...'
                                      : 'Mise à jour...'
                                    : primaryAction.label}
                                </button>
                              ) : null}

                              {showDeliveryProof ? (
                                <div className="booking-code-action">
                                  <input
                                    value={codeInputs[booking.id]?.deliveryCode ?? ''}
                                    onChange={(event) =>
                                      updateCodeInput(
                                        booking.id,
                                        'deliveryCode',
                                        event.target.value,
                                      )
                                    }
                                    placeholder={
                                      language === 'en'
                                        ? 'Delivery code'
                                        : 'Code de livraison'
                                    }
                                  />

                                  <button
                                    type="button"
                                    className="btn primary"
                                    disabled={isUpdating}
                                    onClick={() => confirmDeliveryWithCode(booking)}
                                  >
                                    {isUpdating
                                      ? language === 'en'
                                        ? 'Confirming...'
                                        : 'Confirmation...'
                                      : language === 'en'
                                        ? 'Confirm delivery'
                                        : 'Confirmer la livraison'}
                                  </button>
                                </div>
                              ) : null}
                            </div>
                          ) : null}

                          {(canMessageCurrentBooking || secondaryActions.length > 0) ? (
                            <div className="booking-actions-group booking-actions-secondary">
                              {canMessageCurrentBooking ? (
                                <Link
                                  href={`/messages?bookingId=${booking.id}`}
                                  className="btn secondary"
                                >
                                  Message
                                </Link>
                              ) : null}

                              {secondaryActions.map((action) => (
                                <button
                                  type="button"
                                  className={`btn ${action.variant}`}
                                  disabled={isUpdating}
                                  key={action.nextStatus}
                                  onClick={() =>
                                    updateBookingStatus(booking, action.nextStatus)
                                  }
                                >
                                  {isUpdating
                                    ? language === 'en'
                                      ? 'Updating...'
                                      : 'Mise à jour...'
                                    : action.label}
                                </button>
                              ))}
                            </div>
                          ) : null}

                          {(canRefundBooking || canOpenBookingDispute) ? (
                            <div className="booking-actions-group booking-actions-sensitive">
                              {canRefundBooking ? (
                                <button
                                  type="button"
                                  className="btn danger"
                                  disabled={isUpdating}
                                  onClick={() => cancelBookingWithRefund(booking)}
                                >
                                  {isUpdating
                                    ? language === 'en'
                                      ? 'Refunding...'
                                      : 'Remboursement...'
                                    : language === 'en'
                                      ? 'Cancel and refund'
                                      : 'Annuler et rembourser'}
                                </button>
                              ) : null}

                              {canOpenBookingDispute ? (
                                <Link
                                  href={`/disputes/new?bookingId=${booking.id}`}
                                  className="btn danger"
                                >
                                  {language === 'en' ? 'Open dispute' : 'Ouvrir un litige'}
                                </Link>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      ) : null}

                      {canLeaveReview ? (
                        <div className="booking-review-card">
                          <div className="booking-review-header">
                            <div>
                              <span>{language === 'en' ? 'Review' : 'Avis'}</span>

                              <strong>
                                {language === 'en'
                                  ? `Rate ${getReviewTargetName(booking, user, language)}`
                                  : `Noter ${getReviewTargetName(booking, user, language)}`}
                              </strong>
                            </div>

                            <div className="review-stars" role="radiogroup" aria-label="Note">
                              {[1, 2, 3, 4, 5].map((star) => {
                                const currentRating = Number(reviewInput.rating ?? 5);
                                const active = star <= currentRating;

                                return (
                                  <button
                                    key={star}
                                    type="button"
                                    className={active ? 'review-star active' : 'review-star'}
                                    onClick={() =>
                                      updateReviewInput(booking.id, 'rating', String(star))
                                    }
                                    disabled={isUpdating}
                                    aria-label={`${star} star${star > 1 ? 's' : ''}`}
                                    title={`${star}/5`}
                                  >
                                    ★
                                  </button>
                                );
                              })}

                              <span className="review-rating-text">
                                {Number(reviewInput.rating ?? 5)} / 5
                              </span>
                            </div>
                          </div>

                          <textarea
                            value={reviewInput.comment}
                            onChange={(event) =>
                              updateReviewInput(
                                booking.id,
                                'comment',
                                event.target.value,
                              )
                            }
                            placeholder={
                              language === 'en'
                                ? 'Write a short review...'
                                : 'Rédigez un court avis...'
                            }
                            disabled={isUpdating}
                            rows={3}
                          />

                          <button
                            type="button"
                            className="btn primary"
                            disabled={isUpdating}
                            onClick={() => submitReview(booking)}
                          >
                            {isUpdating
                              ? language === 'en'
                                ? 'Sending...'
                                : 'Envoi...'
                              : language === 'en'
                                ? 'Submit review'
                                : 'Envoyer l’avis'}
                          </button>
                        </div>
                      ) : null}

                      {existingReview ? (
                        <div className="booking-review-done">
                          <span>
                            {language === 'en'
                              ? 'Review submitted'
                              : 'Avis déjà envoyé'}
                          </span>

                          <div className="booking-review-rating">
                            {renderRatingStars(existingReview.rating)}
                          </div>

                          {existingReview.comment ? (
                            <p>{existingReview.comment}</p>
                          ) : null}
                        </div>
                      ) : null}
                    </>
                  ) : null}

                </article>
              );
            })}
          </div>
        ) : null}
      </section>
    </main>
  );
}