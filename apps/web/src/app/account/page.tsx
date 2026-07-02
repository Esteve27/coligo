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
  apiJson,
  getAccountRestrictionFromError,
  getAccountRestrictionFromUser,
  getUserProfile,
  refreshUserProfileFromApi,
  getUserToken,
  isFrontendUserProfile,
  resolveStoredFrontendRole,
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
  amount: string;
  time: string;
  href: string;
  icon: DashboardIconName;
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

function QuickActionTravelerIllustration() {
  return (
    <svg className="role-quick-illustration" viewBox="0 0 1000 260" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="quickBlueTraveler" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0b7ee8" />
          <stop offset="100%" stopColor="#006fe6" />
        </linearGradient>
        <filter id="quickSoftTraveler" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="0.4" />
        </filter>
      </defs>

      <rect x="0" y="0" width="1000" height="260" fill="#f4faff" />
      <rect x="0" y="150" width="1000" height="110" fill="#ffffff" opacity="0.46" />

      <g opacity="0.24" fill="#cde8ff">
        <ellipse cx="140" cy="74" rx="34" ry="16" />
        <ellipse cx="170" cy="66" rx="44" ry="22" />
        <ellipse cx="205" cy="76" rx="40" ry="18" />
        <rect x="128" y="74" width="110" height="12" rx="6" />

        <ellipse cx="792" cy="62" rx="34" ry="16" />
        <ellipse cx="822" cy="52" rx="42" ry="23" />
        <ellipse cx="858" cy="66" rx="42" ry="18" />
        <rect x="780" y="64" width="112" height="12" rx="6" />
      </g>

      <g opacity="0.11" fill="#0b7ee8">
        <rect x="384" y="96" width="48" height="96" rx="7" />
        <rect x="445" y="58" width="54" height="134" rx="7" />
        <rect x="514" y="104" width="62" height="88" rx="8" />
        <rect x="592" y="70" width="45" height="122" rx="7" />
        <rect x="654" y="112" width="50" height="80" rx="7" />
        <path d="M462 58 488 24l11 34Z" />
        <path d="M592 70 618 38l19 32Z" />
      </g>

      <g opacity="0.34" stroke="#0877e8" strokeWidth="3" strokeDasharray="10 13" fill="none" strokeLinecap="round">
        <path d="M98 120 C168 38, 252 42, 320 104 S438 166, 500 102 S660 24, 752 78 S864 156, 928 92" />
      </g>

      <g className="role-quick-bg-pin" transform="translate(78 105) scale(0.72)" opacity="0.46">
        <path d="M0-46c-25 0-45 19-45 43 0 35 45 82 45 82S45 32 45-3C45-27 25-46 0-46Z" fill="url(#quickBlueTraveler)" />
        <circle cx="0" cy="-4" r="13" fill="#fff" opacity="0.94" />
      </g>

      <g className="role-quick-bg-plane" transform="translate(895 78) rotate(-14) scale(0.58)" opacity="0.45">
        <path d="M0 18 106 0c8-1 15 2 20 8L94 22l28 24-15 7-43-20-31 9 20 24-12 6L8 44l-40 10-8-10 40-26Z" fill="#0877e8" opacity="0.5" />
      </g>

      <g className="role-quick-bg-user" transform="translate(262 77) scale(0.68)" opacity="0.48">
        <circle cx="0" cy="0" r="36" fill="url(#quickBlueTraveler)" opacity="0.92" />
        <circle cx="0" cy="-9" r="10" fill="none" stroke="#fff" strokeWidth="6" />
        <path d="M-20 20c5-15 18-22 20-22s15 7 20 22" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      </g>
    </svg>
  );
}

function QuickActionShipperIllustration() {
  return (
    <svg className="role-quick-illustration" viewBox="0 0 1000 260" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="quickBlueShipper" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0b7ee8" />
          <stop offset="100%" stopColor="#006fe6" />
        </linearGradient>
      </defs>

      <rect x="0" y="0" width="1000" height="260" fill="#f4faff" />
      <rect x="0" y="150" width="1000" height="110" fill="#ffffff" opacity="0.46" />

      <g opacity="0.24" fill="#cde8ff">
        <ellipse cx="152" cy="60" rx="30" ry="14" />
        <ellipse cx="182" cy="50" rx="40" ry="22" />
        <ellipse cx="220" cy="64" rx="38" ry="17" />
        <rect x="142" y="62" width="105" height="11" rx="6" />

        <ellipse cx="820" cy="62" rx="32" ry="15" />
        <ellipse cx="854" cy="52" rx="44" ry="22" />
        <ellipse cx="892" cy="66" rx="40" ry="17" />
        <rect x="810" y="64" width="112" height="12" rx="6" />
      </g>

      <g opacity="0.11" fill="#0b7ee8">
        <rect x="395" y="96" width="50" height="96" rx="7" />
        <rect x="458" y="62" width="54" height="130" rx="7" />
        <rect x="528" y="105" width="60" height="87" rx="8" />
        <rect x="606" y="74" width="46" height="118" rx="7" />
        <rect x="668" y="112" width="50" height="80" rx="7" />
        <path d="M458 62 484 29l28 33Z" />
        <path d="M606 74 632 44l20 30Z" />
      </g>

      <g opacity="0.34" stroke="#0877e8" strokeWidth="3" strokeDasharray="10 13" fill="none" strokeLinecap="round">
        <path d="M92 132 C158 54, 250 50, 318 112 S432 170, 500 104 S650 40, 730 88 S852 150, 930 104" />
      </g>

      <g className="role-quick-bg-pin" transform="translate(80 115) scale(0.68)" opacity="0.46">
        <path d="M0-40c-22 0-40 17-40 39 0 31 40 73 40 73S40 30 40-1C40-23 22-40 0-40Z" fill="url(#quickBlueShipper)" />
        <circle cx="0" cy="-2" r="12" fill="#fff" opacity="0.94" />
      </g>

      <g className="role-quick-bg-pin" transform="translate(924 115) scale(0.68)" opacity="0.46">
        <path d="M0-40c-22 0-40 17-40 39 0 31 40 73 40 73S40 30 40-1C40-23 22-40 0-40Z" fill="url(#quickBlueShipper)" />
        <circle cx="0" cy="-2" r="12" fill="#fff" opacity="0.94" />
      </g>

      <g className="role-quick-bg-user" transform="translate(270 78) scale(0.66)" opacity="0.42">
        <circle cx="0" cy="0" r="32" fill="url(#quickBlueShipper)" opacity="0.9" />
        <circle cx="0" cy="-8" r="9" fill="none" stroke="#fff" strokeWidth="5" />
        <path d="M-18 18c5-13 16-19 18-19s13 6 18 19" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      </g>

      <g className="role-quick-bg-user" transform="translate(738 78) scale(0.66)" opacity="0.42">
        <circle cx="0" cy="0" r="32" fill="url(#quickBlueShipper)" opacity="0.9" />
        <circle cx="0" cy="-8" r="9" fill="none" stroke="#fff" strokeWidth="5" />
        <path d="M-18 18c5-13 16-19 18-19s13 6 18 19" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      </g>
    </svg>
  );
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

function getRoleLabel(role: string | undefined, language: 'fr' | 'en') {
  if (role === 'traveler') return tr(language, 'Voyageur', 'Traveler');
  if (role === 'sender') return tr(language, 'Expéditeur', 'Sender');

  return tr(language, 'Expéditeur', 'Sender');
}

function getTrustTone(score: number) {
  if (score >= 85) return 'excellent';
  if (score >= 70) return 'good';
  if (score >= 50) return 'bronze';
  return 'low';
}

function getTrustToneClass(score: number) {
  return `trust-${getTrustTone(score)}`;
}

function getTrustColorFromScore(score: number) {
  if (score >= 85) return '#16a34a';
  if (score >= 70) return '#2563eb';
  if (score >= 50) return '#d9852f';
  return '#dc2626';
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
      const amount = booking.priceLocal ?? booking.priceUsd;
      const currency = booking.currency ?? 'USD';

      return {
        id: booking.id,
        title: getBookingActivityTitle(booking, language),
        route: getActivityRoute(booking, language),
        amount: formatMoney(amount, currency),
        time: formatRelativeTime(date, language),
        href: '/bookings',
        icon: 'calendar' as DashboardIconName,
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
      label: 'excellent',
      className: 'trust-excellent',
      color: '#16a34a',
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
      label: tr(language, 'argent', 'silver'),
      className: 'trust-good',
      color: '#2563eb',
      reviewCount,
      description:
        reviewCount > 0
          ? tr(language, `${reviewCount} avis reçus. Très bon niveau de confiance.`, `${reviewCount} reviews received. Very good trust level.`)
          : tr(language, 'Très bon niveau de confiance.', 'Very good trust level.'),
    };
  }

  if (score >= 50) {
    return {
      score,
      label: fallbackLevel ?? tr(language, 'bronze', 'bronze'),
      className: 'trust-bronze',
      color: '#d9852f',
      reviewCount,
      description:
        reviewCount > 0
          ? tr(language, `${reviewCount} avis reçus. Le score progressera avec de futures réservations terminées.`, `${reviewCount} reviews received. The score will improve with future completed bookings.`)
          : tr(language, 'Les avis et les réservations terminées amélioreront ce score.', 'Reviews and completed bookings will improve this score.'),
    };
  }

  return {
    score,
    label: tr(language, 'à renforcer', 'to strengthen'),
    className: 'trust-low',
    color: '#dc2626',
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
    clearUserSession();
    window.location.href = '/login';
  }

  const displayName = getDisplayName(user, language);
  const firstName = getFirstName(user, language);
  const effectiveRole = resolveStoredFrontendRole(user, getUserToken()) ?? 'sender';
  const roleLabel = getRoleLabel(effectiveRole, language);
  const trustScore = Math.max(0, Math.min(100, Math.round(trustData.score)));
  const trustLevel = getTrustTone(trustScore) === 'bronze'
    ? 'bronze'
    : trustData.label;
  const trustToneClass = getTrustToneClass(trustScore);
  const trustColor = getTrustColorFromScore(trustScore);
  const isTravelerAccount = effectiveRole === 'traveler';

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

        <section className="dashboard-hero">
          <div className="dashboard-hero-text">
            <span className="dashboard-hero-badge">
              {isTravelerAccount
                ? tr(language, 'Compte voyageur', 'Traveler account')
                : tr(language, 'Compte expéditeur', 'Sender account')}
            </span>

            <h1>
              {tr(language, 'Bonjour', 'Hello')}
              <br />
              <span data-coligo-no-translate>{displayName}.</span>
            </h1>

            <p>
              {tr(language, 'Retrouvez vos colis, vos trajets, vos réservations', 'Find your parcels, trips, bookings')}
              <br />
              {tr(language, 'et les actions principales de votre espace ColiGo.', 'and the main actions in your ColiGo account.')}
            </p>
          </div>

          <aside className="dashboard-profile-banner">
            <div className="dashboard-profile-avatar">
              <DashboardIcon name="user" />
            </div>

            <div className="dashboard-profile-info">
              <span>{roleLabel}</span>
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

        <section className="dashboard-main-grid">
          <article
            className={`dashboard-panel quick-actions-panel role-quick-panel ${
              isTravelerAccount ? 'traveler-mode' : 'sender-mode'
            }`}
          >
            <div className="role-quick-section-heading" data-coligo-no-translate="true">
              <span>{tr(language, 'Actions rapides', 'Quick actions')}</span>
            </div>

            <div className="role-quick-hero-card" data-coligo-no-translate="true">
              {isTravelerAccount ? <QuickActionShipperIllustration /> : <QuickActionTravelerIllustration />}

              <div className="role-quick-hero-content">
                <span className="role-quick-main-icon">
                  <DashboardIcon name={isTravelerAccount ? 'box' : 'user'} />
                </span>

                <h3>
                  {isTravelerAccount
                    ? tr(language, 'Trouvez des expéditeurs', 'Find senders')
                    : tr(language, 'Trouvez un voyageur', 'Find a traveler')}
                </h3>

                <p>
                  {isTravelerAccount
                    ? tr(language, 'Trouvez des expéditeurs ayant des colis à envoyer et développez votre activité.', 'Find senders with parcels to ship and grow your activity.')
                    : tr(language, 'Trouvez un voyageur ayant de l’espace disponible pour transporter votre colis en toute confiance.', 'Find a traveler with available space to transport your parcel with confidence.')}
                </p>

                <Link
                  href={isTravelerAccount ? '/senders' : '/travelers'}
                  className="role-quick-primary-btn"
                >
                  {isTravelerAccount ? tr(language, 'Voir les expéditeurs', 'View senders') : tr(language, 'Voir les voyageurs', 'View travelers')}
                </Link>
              </div>
            </div>

            <div className="role-quick-actions-grid">
              {isTravelerAccount ? (
                <>
                  <Link href="/trips/new" className="role-quick-action-card">
                    <span className="action-icon">
                      <DashboardIcon name="route" />
                    </span>

                    <div>
                      <strong>{tr(language, 'Proposer un trajet', 'Propose a trip')}</strong>
                      <p>{tr(language, 'Ajoutez un trajet et l’espace disponible.', 'Add a trip and available space.')}</p>
                    </div>

                    <span className="role-quick-card-button">{tr(language, 'Publier', 'Publish')}</span>
                  </Link>

                  <Link href="/trips" className="role-quick-action-card">
                    <span className="action-icon">
                      <DashboardIcon name="route" />
                    </span>

                    <div>
                      <strong>{tr(language, 'Mes trajets', 'My trips')}</strong>
                      <p>{tr(language, 'Suivez vos trajets et leur statut.', 'Track your trips and their status.')}</p>
                    </div>

                    <span className="role-quick-card-button">{tr(language, 'Gérer', 'Manage')}</span>
                  </Link>

                  <Link href="/bookings" className="role-quick-action-card">
                    <span className="action-icon">
                      <DashboardIcon name="calendar" />
                    </span>

                    <div>
                      <strong>{tr(language, 'Mes réservations', 'My bookings')}</strong>
                      <p>{tr(language, 'Suivez vos réservations et paiements.', 'Track your bookings and payments.')}</p>
                    </div>

                    <span className="role-quick-card-button">{tr(language, 'Suivre', 'Track')}</span>
                  </Link>
                </>
              ) : (
                <>
                  <Link href="/parcels/new" className="role-quick-action-card">
                    <span className="action-icon">
                      <DashboardIcon name="box" />
                    </span>

                    <div>
                      <strong>{tr(language, 'Envoyer un colis', 'Send a parcel')}</strong>
                      <p>{tr(language, 'Publiez un colis en quelques informations.', 'Publish a parcel in a few details.')}</p>
                    </div>

                    <span className="role-quick-card-button">{tr(language, 'Publier', 'Publish')}</span>
                  </Link>

                  <Link href="/parcels" className="role-quick-action-card">
                    <span className="action-icon">
                      <DashboardIcon name="route" />
                    </span>

                    <div>
                      <strong>{tr(language, 'Mes colis', 'My parcels')}</strong>
                      <p>{tr(language, 'Gérez vos colis et trouvez un trajet.', 'Manage your parcels and find a trip.')}</p>
                    </div>

                    <span className="role-quick-card-button">{tr(language, 'Gérer', 'Manage')}</span>
                  </Link>

                  <Link href="/bookings" className="role-quick-action-card">
                    <span className="action-icon">
                      <DashboardIcon name="calendar" />
                    </span>

                    <div>
                      <strong>{tr(language, 'Mes réservations', 'My bookings')}</strong>
                      <p>{tr(language, 'Suivez vos réservations et paiements.', 'Track your bookings and payments.')}</p>
                    </div>

                    <span className="role-quick-card-button">{tr(language, 'Suivre', 'Track')}</span>
                  </Link>
                </>
              )}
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
                          <span className="activity-item-amount">{activity.amount}</span>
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

                    <div>
                        <strong>{tr(language, 'Aucune activité récente', 'No recent activity')}</strong>
                        <p>
                        {tr(language, 'Les prochaines réservations apparaîtront ici lorsqu’un colis sera associé à un trajet.', 'Upcoming bookings will appear here once a parcel is matched with a trip.')}
                        </p>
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

        <section className="account-bottom-legal-access">
          <div>
            <span>{tr(language, 'Cadre légal ColiGo', 'ColiGo legal framework')}</span>
            <strong>{tr(language, 'Conditions, confidentialité et règles de sécurité', 'Terms, privacy and safety rules')}</strong>
            <p>
              {tr(
                language,
                'Retrouvez sur une seule page les règles d’utilisation, la confidentialité, la conformité, les articles interdits, les responsabilités et la gestion des litiges.',
                'Find on one page the terms of use, privacy, compliance, prohibited items, responsibilities and dispute handling rules.',
              )}
            </p>
          </div>

          <Link href="/legal" className="account-bottom-legal-button">
            <span>{tr(language, 'Consulter le document légal', 'Read the legal document')}</span>
            <DashboardIcon name="arrow" />
          </Link>
        </section>
      </section>
    </main>
  );
}



