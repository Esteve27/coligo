'use client';

import Link from 'next/link';
import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from 'react';
import {
  clearUserSession,
  logoutSession,
  apiJson,
  getAccountRestrictionFromError,
  getAccountRestrictionFromUser,
  getUserProfile,
  refreshUserProfileFromApi,
  getUserToken,
  isFrontendUserProfile,
  type AccountRestrictionInfo,
  type AuthUser,
} from '../../lib/api';
import AppNavbar from '../components/AppNavbar';
import { AiSupportFloatingButton } from '../../components/AiSupportFloatingButton';
import { useLanguage } from '../../lib/useLanguage';

type DashboardIconName =
  | 'home'
  | 'user'
  | 'box'
  | 'route'
  | 'calendar'
  | 'logout'
  | 'shield'
  | 'bolt'
  | 'id'
  | 'arrow'
  | 'wallet'
  | 'edit';

type ParcelActivityItem = {
  id?: string;
  title?: string;
  weightKg?: number;
  departureCity?: string;
  departureCountry?: string;
  arrivalCity?: string;
  arrivalCountry?: string;
};

type TripActivityItem = {
  id?: string;
  departureCity?: string;
  departureCountry?: string;
  arrivalCity?: string;
  arrivalCountry?: string;
  departureDate?: string;
  arrivalDate?: string;
};

type BookingActivityItem = {
  id: string;
  senderId?: string;
  travelerId?: string;
  status?: string;
  paymentStatus?: string;
  priceLocal?: number;
  priceUsd?: number;
  currency?: string;
  createdAt?: string;
  updatedAt?: string;
  parcel?: ParcelActivityItem;
  trip?: TripActivityItem;
};

type ReviewItem = {
  id?: string;
  rating?: number;
  score?: number;
  revieweeId?: string;
  reviewedUserId?: string;
  targetUserId?: string;
  travelerId?: string;
  senderId?: string;
  createdAt?: string;
};

type RecentActivity = {
  id: string;
  title: string;
  route: string;
  time: string;
  href: string;
  icon: DashboardIconName;
  statusLabel: string;
  statusVariant: 'completed' | 'dispute' | 'cancelled' | 'default';
};

type TrustDashboardData = {
  score: number;
  label: string;
  className: string;
  color: string;
  description: string;
  reviewCount: number;
};

function tr(language: 'fr' | 'en', fr: string, en: string) {
  return language === 'fr' ? fr : en;
}

function DashboardIcon({ name }: { name: DashboardIconName }) {
  const commonProps = {
    width: 22,
    height: 22,
    viewBox: '0 0 24 24',
    fill: 'none',
    xmlns: 'http://www.w3.org/2000/svg',
    'aria-hidden': true,
  };

  if (name === 'home') {
    return (
      <svg {...commonProps}>
        <path d="M4 10.7 12 4l8 6.7V20a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1v-9.3Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    );
  }

  if (name === 'user') {
    return (
      <svg {...commonProps}>
        <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" stroke="currentColor" strokeWidth="1.8" />
        <path d="M4.8 20c.9-4 3.5-6 7.2-6s6.3 2 7.2 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }

  if (name === 'box') {
    return (
      <svg {...commonProps}>
        <path d="m12 3 8 4.4v9.2L12 21l-8-4.4V7.4L12 3Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M4.6 7.7 12 12l7.4-4.3M12 12v8.3" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    );
  }

  if (name === 'route') {
    return (
      <svg {...commonProps}>
        <path d="M6.5 7.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM17.5 21.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" stroke="currentColor" strokeWidth="1.8" />
        <path d="M9 5h3.5a3.5 3.5 0 0 1 0 7H11a3.5 3.5 0 0 0 0 7h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }

  if (name === 'calendar') {
    return (
      <svg {...commonProps}>
        <path d="M7 3v3M17 3v3M4 9h16M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (name === 'logout') {
    return (
      <svg {...commonProps}>
        <path d="M10 5H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h4M15 8l4 4-4 4M9 12h10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (name === 'shield') {
    return (
      <svg {...commonProps}>
        <path d="M12 3 19 6v5.5c0 4.4-2.8 7.7-7 9.5-4.2-1.8-7-5.1-7-9.5V6l7-3Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="m9 12 2 2 4-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (name === 'bolt') {
    return (
      <svg {...commonProps}>
        <path d="M13 2 5 13h6l-1 9 8-12h-6l1-8Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    );
  }

  if (name === 'id') {
    return (
      <svg {...commonProps}>
        <path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6Z" stroke="currentColor" strokeWidth="1.8" />
        <path d="M8 9h8M8 13h4M8 17h7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }

  if (name === 'wallet') {
    return (
      <svg {...commonProps}>
        <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H19a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H6.5A2.5 2.5 0 0 1 4 17.5v-10Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M4 8h15M15.5 14.5H20v-4h-4.5a2 2 0 0 0 0 4Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    );
  }

  if (name === 'edit') {
    return (
      <svg {...commonProps}>
        <path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    );
  }

  return (
    <svg {...commonProps}>
      <path d="M9 5l7 7-7 7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function isGenericProfileName(value: string) {
  const normalized = value
    .replace(/[.]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

  return [
    '',
    'user',
    'your account',
    'votre compte',
    'mon compte',
    'my account',
    'your space',
    'votre espace',
  ].includes(normalized);
}

function getDisplayName(user: AuthUser | null, language: 'fr' | 'en' = 'fr') {
  const fallback = language === 'en' ? 'User' : 'Utilisateur';

  if (!user) return fallback;

  const fullName = `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim();

  if (fullName && !isGenericProfileName(fullName)) {
    return fullName;
  }

  if (user.email && !isGenericProfileName(user.email)) {
    return user.email;
  }

  return fallback;
}

function getFirstName(user: AuthUser | null, language: 'fr' | 'en' = 'fr') {
  const fallback = language === 'en' ? 'User' : 'Utilisateur';

  if (!user) return fallback;

  if (user.firstName && !isGenericProfileName(user.firstName)) {
    return user.firstName;
  }

  return getDisplayName(user, language).split(' ')[0] || fallback;
}

type VerificationState = 'verified' | 'pending' | 'unverified';

/** Lecture seule du dossier KYC : GET /kyc/me renvoie un objet ou null. */
function normalizeKycStatus(data: unknown) {
  const record =
    data && typeof data === 'object' && !Array.isArray(data) && 'data' in data
      ? (data as { data: unknown }).data
      : data;

  if (!record || typeof record !== 'object' || Array.isArray(record)) return '';

  const status = (record as { status?: unknown }).status;

  return typeof status === 'string' ? status.toLowerCase() : '';
}

function getVerificationState(
  kycStatus: string,
  isKycVerified?: boolean,
): VerificationState {
  if (kycStatus === 'approved' || kycStatus === 'verified') return 'verified';

  if (['pending', 'submitted', 'under_review'].includes(kycStatus)) {
    return 'pending';
  }

  // Un refus revient à « non vérifié » : la notification explique le motif.
  if (kycStatus === 'rejected') return 'unverified';

  // Aucun dossier : le flag de profil ne sert que de repli « vérifié ».
  return isKycVerified ? 'verified' : 'unverified';
}

// Compte unique (PHASE 64-B) : le badge de profil reflète l'état d'identité
// (KYC), pas un « type de compte ». On n'étiquette plus le compte en
// « Voyageur » / « Expéditeur ».
function getIdentityStatusLabel(
  state: VerificationState,
  language: 'fr' | 'en',
) {
  if (state === 'verified') {
    return tr(language, 'Identité vérifiée', 'Identity verified');
  }

  if (state === 'pending') {
    return tr(language, 'Vérification en attente', 'Verification pending');
  }

  return tr(language, 'Identité non vérifiée', 'Identity not verified');
}

function getTrustTone(score: number) {
  if (score >= 85) return 'platinum';
  if (score >= 70) return 'gold';
  if (score >= 40) return 'silver';
  return 'bronze';
}

function getTrustToneClass(score: number) {
  return `trust-${getTrustTone(score)}`;
}

function getTrustColorFromScore(score: number) {
  if (score >= 85) return '#0891b2';
  if (score >= 70) return '#c9a227';
  if (score >= 40) return '#8a97ab';
  return '#b5713b';
}

function getTrustLevelLabel(level?: string) {
  return level || 'bronze';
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

function formatMoney(value?: number, currency = 'USD') {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '—';
  }

  return `${value.toLocaleString('fr-FR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} ${currency}`;
}

function formatRelativeTime(value: string | undefined, language: 'fr' | 'en') {
  if (!value) return tr(language, 'Date inconnue', 'Unknown date');

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return tr(language, 'Date inconnue', 'Unknown date');
  }

  const diffMs = Date.now() - date.getTime();
  const diffMinutes = Math.max(1, Math.floor(diffMs / 60000));
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMinutes < 60) return ` ${diffMinutes} min`;
  if (diffHours < 24) return ` ${diffHours} h`;
  if (diffDays < 7) return ` ${diffDays} ${language === 'fr' ? 'j' : 'd'}`;

  return date.toLocaleDateString(language === 'fr' ? 'fr-CA' : 'en-CA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function normalizeActivityKey(value: string | undefined) {
  return (value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[\s-]+/g, '_')
    .trim();
}

function getActivityRoute(booking: BookingActivityItem, language: 'fr' | 'en') {
  const departureValue =
    booking.trip?.departureCity ??
    booking.parcel?.departureCity ??
    booking.trip?.departureCountry ??
    booking.parcel?.departureCountry;

  const arrivalValue =
    booking.trip?.arrivalCity ??
    booking.parcel?.arrivalCity ??
    booking.trip?.arrivalCountry ??
    booking.parcel?.arrivalCountry;

  const departure = departureValue || tr(language, 'Départ inconnu', 'Unknown departure');
  const arrival = arrivalValue || tr(language, 'Arrivée inconnue', 'Unknown arrival');

  return `${departure} → ${arrival}`;
}

function getBookingActivityTitle(booking: BookingActivityItem, language: 'fr' | 'en') {
  const status = normalizeActivityKey(booking.status);
  const paymentStatus = normalizeActivityKey(booking.paymentStatus);

  const statusLabels: Record<string, { fr: string; en: string }> = {
    delivered: { fr: 'Livraison terminée', en: 'Delivery completed' },
    delivery_completed: { fr: 'Livraison terminée', en: 'Delivery completed' },
    livraison_terminee: { fr: 'Livraison terminée', en: 'Delivery completed' },
    completed: { fr: 'Livraison terminée', en: 'Delivery completed' },
    in_transit: { fr: 'Colis en transit', en: 'Parcel in transit' },
    parcel_in_transit: { fr: 'Colis en transit', en: 'Parcel in transit' },
    colis_en_transit: { fr: 'Colis en transit', en: 'Parcel in transit' },
    picked_up: { fr: 'Colis récupéré', en: 'Parcel picked up' },
    parcel_picked_up: { fr: 'Colis récupéré', en: 'Parcel picked up' },
    colis_recupere: { fr: 'Colis récupéré', en: 'Parcel picked up' },
    accepted: { fr: 'Réservation acceptée', en: 'Booking accepted' },
    booking_accepted: { fr: 'Réservation acceptée', en: 'Booking accepted' },
    reservation_acceptee: { fr: 'Réservation acceptée', en: 'Booking accepted' },
    cancelled: { fr: 'Réservation annulée', en: 'Booking cancelled' },
    canceled: { fr: 'Réservation annulée', en: 'Booking cancelled' },
    booking_cancelled: { fr: 'Réservation annulée', en: 'Booking cancelled' },
    reservation_annulee: { fr: 'Réservation annulée', en: 'Booking cancelled' },
    disputed: { fr: 'Litige ouvert', en: 'Dispute opened' },
    dispute_opened: { fr: 'Litige ouvert', en: 'Dispute opened' },
    litige_ouvert: { fr: 'Litige ouvert', en: 'Dispute opened' },
    pending: { fr: 'Réservation créée', en: 'Booking created' },
    created: { fr: 'Réservation créée', en: 'Booking created' },
  };

  if (statusLabels[status]) {
    return statusLabels[status][language];
  }

  const paymentLabels: Record<string, { fr: string; en: string }> = {
    paid: { fr: 'Paiement confirmé', en: 'Payment confirmed' },
    payment_confirmed: { fr: 'Paiement confirmé', en: 'Payment confirmed' },
    paiement_confirme: { fr: 'Paiement confirmé', en: 'Payment confirmed' },
    pending: { fr: 'Paiement en attente', en: 'Payment pending' },
    unpaid: { fr: 'Paiement en attente', en: 'Payment pending' },
  };

  if (paymentLabels[paymentStatus]) {
    return paymentLabels[paymentStatus][language];
  }

  return tr(language, 'Réservation créée', 'Booking created');
}

function getActivityStatusBadge(title: string, language: 'fr' | 'en') {
  const normalized = title.toLowerCase();

  if (normalized.includes('livraison terminée') || normalized.includes('delivery completed')) {
    return { label: tr(language, 'Terminé', 'Completed'), variant: 'completed' as const };
  }

  if (normalized.includes('litige ouvert') || normalized.includes('dispute opened')) {
    return { label: tr(language, 'À traiter', 'To review'), variant: 'dispute' as const };
  }

  if (normalized.includes('réservation annulée') || normalized.includes('booking cancelled')) {
    return { label: tr(language, 'Annulée', 'Cancelled'), variant: 'cancelled' as const };
  }

  return { label: tr(language, 'Activité', 'Activity'), variant: 'default' as const };
}

function buildRecentActivities(bookings: BookingActivityItem[], user: AuthUser | null, language: 'fr' | 'en') {
  if (!user?.id) return [];

  return bookings
    .filter((booking) => {
      return booking.senderId === user.id || booking.travelerId === user.id;
    })
    .sort((a, b) => {
      const first = new Date(a.updatedAt ?? a.createdAt ?? 0).getTime();
      const second = new Date(b.updatedAt ?? b.createdAt ?? 0).getTime();

      return second - first;
    })
    .slice(0, 4)
    .map((booking) => {
      const date = booking.updatedAt ?? booking.createdAt;
      const title = getBookingActivityTitle(booking, language);
      const status = getActivityStatusBadge(title, language);

      return {
        id: booking.id,
        title,
        route: getActivityRoute(booking, language),
        time: formatRelativeTime(date, language),
        href: '/bookings',
        icon: 'calendar' as DashboardIconName,
        statusLabel: status.label,
        statusVariant: status.variant,
      };
    });
}

function getTrustDataFromScore(
  scoreValue: number,
  fallbackLevel: string | undefined,
  reviewCount = 0,
  language: 'fr' | 'en' = 'en',
): TrustDashboardData {
  const score = Math.max(0, Math.min(100, Math.round(scoreValue)));

  if (score >= 85) {
    return {
      score,
      label: tr(language, 'Platine', 'Platinum'),
      className: 'trust-platinum',
      color: '#0891b2',
      reviewCount,
      description:
        reviewCount > 0
          ? tr(language, `${reviewCount} avis reçus. Niveau de confiance excellent.`, `${reviewCount} reviews received. Excellent trust level.`)
          : tr(language, 'Niveau de confiance excellent.', 'Excellent trust level.'),
    };
  }

  if (score >= 70) {
    return {
      score,
      label: tr(language, 'Or', 'Gold'),
      className: 'trust-gold',
      color: '#c9a227',
      reviewCount,
      description:
        reviewCount > 0
          ? tr(language, `${reviewCount} avis reçus. Très bon niveau de confiance.`, `${reviewCount} reviews received. Very good trust level.`)
          : tr(language, 'Très bon niveau de confiance.', 'Very good trust level.'),
    };
  }

  if (score >= 40) {
    return {
      score,
      label: tr(language, 'Argent', 'Silver'),
      className: 'trust-silver',
      color: '#8a97ab',
      reviewCount,
      description:
        reviewCount > 0
          ? tr(language, `${reviewCount} avis reçus. Le score progressera avec de futures réservations terminées.`, `${reviewCount} reviews received. The score will improve with future completed bookings.`)
          : tr(language, 'Les avis et les réservations terminées amélioreront ce score.', 'Reviews and completed bookings will improve this score.'),
    };
  }

  return {
    score,
    label: tr(language, 'Bronze', 'Bronze'),
    className: 'trust-bronze',
    color: '#b5713b',
    reviewCount,
    description:
      reviewCount > 0
        ? tr(language, `${reviewCount} avis reçus. Le niveau de confiance doit être renforcé.`, `${reviewCount} reviews received. The trust level needs to be strengthened.`)
        : tr(language, 'Le niveau de confiance doit être renforcé avec des réservations terminées et des avis positifs.', 'The trust level needs to be strengthened with completed bookings and positive reviews.'),
  };
}

function computeTrustFromReviews(
  reviews: ReviewItem[],
  user: AuthUser | null,
  fallbackScore: number,
  fallbackLevel: string | undefined,
  language: 'fr' | 'en',
) {
  if (!user?.id) {
    return getTrustDataFromScore(fallbackScore, fallbackLevel, 0, language);
  }

  const receivedReviews = reviews.filter((review) => {
    return (
      review.revieweeId === user.id ||
      review.reviewedUserId === user.id ||
      review.targetUserId === user.id ||
      review.travelerId === user.id ||
      review.senderId === user.id
    );
  });

  if (receivedReviews.length === 0) {
    return getTrustDataFromScore(fallbackScore, fallbackLevel, 0, language);
  }

  const ratings = receivedReviews
    .map((review) => {
      if (typeof review.rating === 'number') return review.rating;
      if (typeof review.score === 'number') return review.score;

      return 0;
    })
    .filter((rating) => Number.isFinite(rating) && rating > 0);

  if (ratings.length === 0) {
    return getTrustDataFromScore(fallbackScore, fallbackLevel, receivedReviews.length, language);
  }

  const maxRating = Math.max(...ratings) <= 5 ? 5 : 100;
  const average =
    ratings.reduce((total, rating) => total + rating, 0) / ratings.length;
  const score = (average / maxRating) * 100;

  return getTrustDataFromScore(score, fallbackLevel, receivedReviews.length, language);
}

function formatRestrictionDate(value?: string, language: 'fr' | 'en' = 'fr') {
  if (!value) return '';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '';

  return date.toLocaleString(language === 'en' ? 'en-CA' : 'fr-CA', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function AccountRestrictionOverlay({
  restriction,
  onLogout,
}: {
  restriction: AccountRestrictionInfo;
  onLogout: () => void;
}) {
  const { language } = useLanguage();
  const restrictionEnd = formatRestrictionDate(restriction.restrictedUntil, language);

  return (
    <div className="account-restriction-backdrop" role="alertdialog" aria-modal="true">
      <section className="account-restriction-modal">
        <div className="account-restriction-icon">
          <DashboardIcon name="shield" />
        </div>

        <span className="account-restriction-eyebrow">
          {tr(language, 'Accès bloqué', 'Access blocked')}
        </span>

        <h1>{restriction.title}</h1>

        <p>{restriction.message}</p>

        {restriction.reason ? (
          <div className="account-restriction-reason">
            <span>{tr(language, 'Motif', 'Reason')}</span>
            <strong>{restriction.reason}</strong>
          </div>
        ) : null}

        {restrictionEnd ? (
          <div className="account-restriction-reason">
            <span>{tr(language, 'Fin prévue', 'Expected end')}</span>
            <strong>{restrictionEnd}</strong>
          </div>
        ) : null}

        <div className="account-restriction-note">
          {tr(language, 'Les actions sensibles sont temporairement bloquées : colis, trajets, réservations, paiements, messages et litiges. Vous pouvez toujours contacter le support ou vous déconnecter.', 'Sensitive actions are temporarily blocked: parcels, trips, bookings, payments, messages and disputes. You can still contact support or log out.')}
        </div>

        <div className="account-restriction-actions">
          <Link href="/support" className="btn primary account-restriction-logout">
            <DashboardIcon name="shield" />
            <span>{tr(language, 'Contacter le support', 'Contact support')}</span>
          </Link>

          <button
            type="button"
            className="btn secondary account-restriction-logout"
            onClick={onLogout}
          >
            <DashboardIcon name="logout" />
            <span>{tr(language, 'Déconnexion', 'Log out')}</span>
          </button>
        </div>
      </section>
    </div>
  );
}

export default function AccountPage() {
  const { language } = useLanguage();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [kycStatus, setKycStatus] = useState('');
  const [accountRestriction, setAccountRestriction] =
    useState<AccountRestrictionInfo | null>(null);

  const [rawBookings, setRawBookings] = useState<BookingActivityItem[]>([]);
  const [trustData, setTrustData] = useState<TrustDashboardData>(
    getTrustDataFromScore(50, 'bronze', 0, language),
  );

  const recentActivities = useMemo(
    () => buildRecentActivities(rawBookings, user, language),
    [rawBookings, user, language],
  );

  useEffect(() => {
    async function loadDashboardData() {
      const token = getUserToken();
      const storedProfile = getUserProfile();

      if (!token) {
        window.location.href = '/login';
        return;
      }

      if (!isFrontendUserProfile(storedProfile)) {
        clearUserSession();
        window.location.href = '/login?frontendOnly=1';
        return;
      }

      let activeProfile = storedProfile;
      setUser(storedProfile);

      try {
        const freshProfile = await refreshUserProfileFromApi(token);

        if (isFrontendUserProfile(freshProfile)) {
          activeProfile = freshProfile;
          setUser(freshProfile);
        }
      } catch {
        activeProfile = storedProfile;
      }

      // Statut KYC réel, en lecture seule : aucun POST, isKycVerified jamais écrit.
      try {
        const kycData = await apiJson<unknown>('/kyc/me', {
          method: 'GET',
          token,
        });

        setKycStatus(normalizeKycStatus(kycData));
      } catch {
        setKycStatus('');
      }

      const profileRestriction = getAccountRestrictionFromUser(activeProfile);

      const fallbackScore = activeProfile?.trustScore ?? 50;
      const fallbackLevel = getTrustLevelLabel(activeProfile?.trustLevel);

      setTrustData(getTrustDataFromScore(fallbackScore, fallbackLevel, 0, language));

      if (profileRestriction) {
        setAccountRestriction(profileRestriction);
        setRawBookings([]);
        return;
      }

      try {
        const bookingsData = await apiJson<unknown>('/bookings', {
          method: 'GET',
          token,
        });

        const bookings = normalizeList<BookingActivityItem>(bookingsData);
        setRawBookings(bookings);
      } catch (err) {
        const restriction = getAccountRestrictionFromError(err);

        if (restriction) {
          setAccountRestriction(restriction);
          setRawBookings([]);
          return;
        }

        setRawBookings([]);
      }

      try {
        const reviewsData = await apiJson<unknown>('/reviews', {
          method: 'GET',
          token,
        });

        const reviews = normalizeList<ReviewItem>(reviewsData);

        setTrustData(
          computeTrustFromReviews(
            reviews,
            activeProfile,
            fallbackScore,
            fallbackLevel,
            language,
          ),
        );
      } catch (err) {
        const restriction = getAccountRestrictionFromError(err);

        if (restriction) {
          setAccountRestriction(restriction);
          return;
        }

        setTrustData(getTrustDataFromScore(fallbackScore, fallbackLevel, 0, language));
      }
    }

    loadDashboardData();
  }, [language]);

  function logoutRestrictedAccount() {
    // Révoque le refresh token côté serveur puis vide la session locale.
    void logoutSession().finally(() => {
      window.location.href = '/login';
    });
  }

  const [deleteError, setDeleteError] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);

  async function handleDeleteAccount() {
    const confirmText = tr(
      language,
      'Supprimer définitivement votre compte ? Vos données personnelles seront anonymisées. Cette action est irréversible.',
      'Permanently delete your account? Your personal data will be anonymized. This cannot be undone.',
    );

    if (!window.confirm(confirmText)) {
      return;
    }

    const password = window.prompt(
      tr(
        language,
        'Confirmez avec votre mot de passe :',
        'Confirm with your password:',
      ),
    );

    if (!password) {
      return;
    }

    setDeleteLoading(true);
    setDeleteError('');

    try {
      await apiJson('/users/me', {
        method: 'DELETE',
        token: getUserToken(),
        body: { password },
      });

      clearUserSession();
      window.location.href = '/login';
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : tr(language, 'Suppression impossible.', 'Unable to delete account.'),
      );
    } finally {
      setDeleteLoading(false);
    }
  }

  const displayName = getDisplayName(user, language);
  const firstName = getFirstName(user, language);
  const verificationState = getVerificationState(kycStatus, user?.isKycVerified);
  const identityStatusLabel = getIdentityStatusLabel(verificationState, language);
  const trustScore = Math.max(0, Math.min(100, Math.round(trustData.score)));
  const trustLevel = trustData.label;
  const trustToneClass = getTrustToneClass(trustScore);
  const trustColor = getTrustColorFromScore(trustScore);

  return (
    <main
      data-coligo-no-translate
      className={
        accountRestriction
          ? 'account-dashboard-page account-is-blocked'
          : 'account-dashboard-page'
      }
    >
      <section className="account-dashboard-shell">
        <AppNavbar subtitle={language === 'fr' ? 'Mon espace' : 'User area'} />
        {accountRestriction ? (
          <AccountRestrictionOverlay
            restriction={accountRestriction}
            onLogout={logoutRestrictedAccount}
          />
        ) : null}

        <div className="account-hub-head">
        <section className="dashboard-hero">
          <div className="dashboard-hero-text">
            <h1>
              {tr(language, 'Bonjour', 'Hello')}
              <br />
              <span data-coligo-no-translate>{displayName}.</span>
            </h1>

            <p>
              {tr(language, 'Retrouvez vos colis, vos trajets, vos réservations', 'Find your parcels, trips, bookings')}
              <br />
              {tr(language, 'et les actions principales de votre compte ColiGo.', 'and the main actions in your ColiGo account.')}
            </p>
          </div>

          <aside className="dashboard-profile-banner">
            <div className="dashboard-profile-avatar">
              <DashboardIcon name="user" />
            </div>

            <div className="dashboard-profile-info">
              <span className={`account-status-badge ${verificationState}`}>
                <i aria-hidden="true" />
                {identityStatusLabel}
              </span>
              <strong data-coligo-no-translate>{user?.email ?? '—'}</strong>

              {user?.isKycVerified ? (
                <span className="dashboard-profile-verified">
                  <DashboardIcon name="shield" />
                  {tr(language, 'Identité vérifiée', 'Identity verified')}
                </span>
              ) : null}
            </div>
          </aside>
        </section>

        <section className="dashboard-top-cards">
          <article className="dashboard-card identity-card">
            <div className="dashboard-card-heading">
              <div>
                <span className="dashboard-card-icon-badge">
                  <DashboardIcon name="user" />
                </span>
                <span>{tr(language, 'Identité', 'Identity')}</span>
              </div>

              <Link href="/kyc?mode=identity-edit" className="dashboard-edit-link">
                <DashboardIcon name="edit" />
                <span>{tr(language, 'Modifier', 'Edit')}</span>
              </Link>
            </div>

            <div className="identity-content">
              <div className="identity-avatar">
                <DashboardIcon name="user" />
              </div>

              <div>
                <h2 data-coligo-no-translate>{displayName}</h2>
                <p>{tr(language, 'Pays', 'Country')}: {user?.country ?? 'Canada'}</p>
                <p>{tr(language, 'Ville', 'City')}: {user?.city ?? 'Quebec City'}</p>
              </div>
            </div>
          </article>

          <article
            className={`dashboard-card trust-card ${trustToneClass}`}
            data-trust-level={getTrustTone(trustScore)}
            style={{ '--trust-color': trustColor, '--score': trustScore } as CSSProperties}
          >
            <div className="dashboard-card-heading">
              <div>
                <span className="dashboard-card-icon-badge">
                  <DashboardIcon name="shield" />
                </span>
                <span>{tr(language, 'Confiance', 'Trust')}</span>
              </div>
            </div>

            <div className="trust-content">
              <div>
                <h2>{trustScore}/100</h2>
                <p>
                  {tr(language, 'Niveau', 'Level')}: <strong style={{ color: trustColor }}>{trustLevel}</strong>
                </p>

                <span>{trustData.description}</span>
              </div>

              <div
                className="trust-ring"
                style={{
                  '--score': trustScore,
                  '--trust-color': trustColor,
                  background: `conic-gradient(from -90deg, ${trustColor} 0 ${trustScore}%, #edf2f7 ${trustScore}% 100%)`,
                } as CSSProperties}
              >
                <strong>{trustScore}</strong>
                <span>/100</span>
              </div>
            </div>
          </article>

          <article className="dashboard-card verification-card">
            <div className="dashboard-card-heading">
              <div>
                <span className="dashboard-card-icon-badge">
                  <DashboardIcon name="shield" />
                </span>
                <span>{tr(language, 'Vérification', 'Verification')}</span>
              </div>
            </div>

            <h2>
              {user?.isKycVerified
                ? tr(language, 'Identité vérifiée', 'Identity verified')
                : tr(language, 'Vérification à compléter', 'Verification to complete')}
            </h2>

            <p>
              {tr(language, 'La vérification d’identité renforce la confiance entre expéditeurs et voyageurs.', 'Identity verification helps strengthen trust between senders and travelers.')}
            </p>

            <Link href="/kyc?mode=identity-verification" className="dashboard-primary-btn">
              <span>{tr(language, 'Vérifier mon identité', 'Verify my identity')}</span>
              <DashboardIcon name="arrow" />
            </Link>
          </article>
        </section>
        </div>

        <section className="account-hub-grid">
          {/* Compte unique (PHASE 64-C-FIX) : « Vos actions principales » —
              deux grandes actions de recherche/matching (trouver des voyageurs /
              des expéditeurs) puis des rubans secondaires. Aucune branche de
              rôle, aucun « type de compte ». */}
          <article className="dashboard-panel account-do-panel">
            <div className="account-do-heading">
              <span className="account-do-eyebrow">
                <DashboardIcon name="bolt" />
                {tr(language, 'Actions rapides', 'Quick actions')}
              </span>
              <h2>
                {tr(language, 'Vos actions principales', 'Your main actions')}
              </h2>
            </div>

            <div className="account-do-primary-grid">
              <Link href="/travelers" className="account-do-primary account-do-primary-send">
                <span className="account-do-primary-icon"><DashboardIcon name="route" /></span>
                <span className="account-do-primary-body">
                  <strong>{tr(language, 'Trouver des voyageurs', 'Find travelers')}</strong>
                  <p>
                    {tr(
                      language,
                      'Consultez les trajets disponibles pour transporter votre colis.',
                      'Browse available trips to carry your parcel.',
                    )}
                  </p>
                </span>
                <span className="account-do-primary-cta">
                  {tr(language, 'Rechercher', 'Search')}
                  <DashboardIcon name="arrow" />
                </span>
              </Link>

              <Link href="/senders" className="account-do-primary account-do-primary-trip">
                <span className="account-do-primary-icon"><DashboardIcon name="box" /></span>
                <span className="account-do-primary-body">
                  <strong>{tr(language, 'Trouver des expéditeurs', 'Find senders')}</strong>
                  <p>
                    {tr(
                      language,
                      'Trouvez des colis compatibles avec vos trajets.',
                      'Find parcels that match your trips.',
                    )}
                  </p>
                </span>
                <span className="account-do-primary-cta">
                  {tr(language, 'Explorer', 'Explore')}
                  <DashboardIcon name="arrow" />
                </span>
              </Link>
            </div>

            <div className="account-do-secondary">
              <Link href="/parcels/new" className="account-do-ribbon">
                <span className="account-do-ribbon-icon"><DashboardIcon name="box" /></span>
                <span className="account-do-ribbon-text">
                  <strong>{tr(language, 'Envoyer un colis', 'Send a parcel')}</strong>
                  <small>{tr(language, 'Publier une demande d’envoi', 'Publish a shipping request')}</small>
                </span>
                <DashboardIcon name="arrow" />
              </Link>

              <Link href="/trips/new" className="account-do-ribbon">
                <span className="account-do-ribbon-icon"><DashboardIcon name="route" /></span>
                <span className="account-do-ribbon-text">
                  <strong>{tr(language, 'Publier un trajet', 'Publish a trip')}</strong>
                  <small>{tr(language, 'Indiquer votre espace disponible', 'Indicate your available space')}</small>
                </span>
                <DashboardIcon name="arrow" />
              </Link>

              <Link href="/bookings" className="account-do-ribbon">
                <span className="account-do-ribbon-icon"><DashboardIcon name="calendar" /></span>
                <span className="account-do-ribbon-text">
                  <strong>{tr(language, 'Mes réservations', 'My bookings')}</strong>
                  <small>{tr(language, 'Suivre vos échanges', 'Track your exchanges')}</small>
                </span>
                <DashboardIcon name="arrow" />
              </Link>

              <Link href="/wallet" className="account-do-ribbon">
                <span className="account-do-ribbon-icon"><DashboardIcon name="wallet" /></span>
                <span className="account-do-ribbon-text">
                  <strong>{tr(language, 'Portefeuille', 'Wallet')}</strong>
                  <small>{tr(language, 'Vos gains et versements', 'Your earnings and payouts')}</small>
                </span>
                <DashboardIcon name="arrow" />
              </Link>
            </div>
          </article>

          <article className="dashboard-panel activity-panel">
            <div className="activity-heading">
              <div>
                <DashboardIcon name="bolt" />
                <span>{tr(language, 'Activité récente', 'Recent activity')}</span>
              </div>

              <Link href="/bookings">{tr(language, 'Voir tout', 'View all')}</Link>
            </div>

            <div className="activity-list">
                {recentActivities.length > 0 ? (
                    recentActivities.map((activity) => (
                    <Link href={activity.href} className="activity-item" key={activity.id}>
                        <span className="activity-icon">
                        <DashboardIcon name={activity.icon} />
                        </span>

                        <div className="activity-item-body">
                        <strong>{activity.title}</strong>
                        <span className="activity-item-route">{activity.route}</span>
                        </div>

                        <div className="activity-item-meta">
                          <span className={`activity-item-status activity-item-status-${activity.statusVariant}`}>
                            {activity.statusLabel}
                          </span>
                          <small>{activity.time}</small>
                        </div>
                        <DashboardIcon name="arrow" />
                    </Link>
                    ))
                ) : (
                    <div className="dashboard-empty-activity">
                    <span className="activity-icon">
                        <DashboardIcon name="calendar" />
                    </span>

                    <div className="dashboard-empty-activity-body">
                        <strong>{tr(language, 'Aucune activité pour l’instant', 'Nothing here yet')}</strong>
                        <p>
                        {tr(language, 'Publiez un colis ou un trajet : vos réservations et leur suivi apparaîtront ici.', 'Publish a parcel or a trip: your bookings and their tracking will appear here.')}
                        </p>

                        <div className="dashboard-empty-activity-actions">
                          <Link href="/parcels/new" className="dashboard-empty-activity-btn primary">
                            {tr(language, 'Envoyer un colis', 'Send a parcel')}
                          </Link>
                          <Link href="/trips/new" className="dashboard-empty-activity-btn">
                            {tr(language, 'Publier un trajet', 'Publish a trip')}
                          </Link>
                        </div>
                    </div>
                    </div>
                )}
            </div>
          </article>
        </section>

        <section className="dashboard-security-strip">
          <div>
            <span>
              <DashboardIcon name="shield" />
            </span>

            <div>
              <strong>{tr(language, 'Votre sécurité est notre priorité', 'Your safety is our priority')}</strong>
              <p>
                {tr(language, 'ColiGo favorise des échanges fiables avec vérification d’identité, avis utilisateurs et support disponible.', 'ColiGo supports reliable exchanges with identity verification, user reviews and available support.')}
              </p>
            </div>
          </div>
                
          <div className="dashboard-security-actions">
            <Link href="/support" className="dashboard-outline-btn">
              <span>{tr(language, 'Support', 'Support')}</span>
              <DashboardIcon name="arrow" />
            </Link>

            <Link href="/kyc" className="dashboard-outline-btn">
              <span>{tr(language, 'En savoir plus', 'Learn more')}</span>
              <DashboardIcon name="arrow" />
            </Link>
          </div>
        </section>

        {/* PHASE 64-C-FIX : paire de cartes premium cohérentes (même famille
            visuelle) — cadre légal + compte/sécurité. */}
        <section className="account-footer-cards">
          <article className="account-footer-card">
            <span className="account-footer-card-icon">
              <DashboardIcon name="shield" />
            </span>

            <div className="account-footer-card-body">
              <h3>{tr(language, 'Cadre légal et confidentialité', 'Legal and privacy')}</h3>
              <p>
                {tr(
                  language,
                  'Consultez les conditions d’utilisation, la politique de confidentialité et les règles de sécurité de la plateforme.',
                  'Read the terms of use, the privacy policy and the platform safety rules.',
                )}
              </p>
            </div>

            <div className="account-footer-card-actions">
              <Link href="/legal" className="account-footer-btn primary">
                <span>{tr(language, 'Consulter les documents', 'View the documents')}</span>
                <DashboardIcon name="arrow" />
              </Link>
            </div>
          </article>

          <article className="account-footer-card">
            <span className="account-footer-card-icon">
              <DashboardIcon name="user" />
            </span>

            <div className="account-footer-card-body">
              <h3>{tr(language, 'Compte et sécurité', 'Account and security')}</h3>
              <p>
                {tr(
                  language,
                  'Gérez votre session et les actions sensibles de votre compte.',
                  'Manage your session and the sensitive actions of your account.',
                )}
              </p>
            </div>

            <div className="account-footer-card-actions">
              <button
                type="button"
                className="account-footer-btn"
                onClick={logoutRestrictedAccount}
              >
                <DashboardIcon name="logout" />
                <span>{tr(language, 'Se déconnecter', 'Log out')}</span>
              </button>

              <button
                type="button"
                className="account-footer-btn danger"
                onClick={handleDeleteAccount}
                disabled={deleteLoading}
              >
                <span>
                  {deleteLoading
                    ? tr(language, 'Suppression...', 'Deleting...')
                    : tr(language, 'Supprimer mon compte', 'Delete my account')}
                </span>
              </button>
            </div>

            {deleteError ? <p className="form-error account-footer-error">{deleteError}</p> : null}
          </article>
        </section>
      </section>
    </main>
  );
}



