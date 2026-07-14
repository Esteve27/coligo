'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  apiJson,
  getActionBlockedFromError,
  getActionBlockedFromUser,
  getFriendlyApiErrorMessage,
  getUserProfile,
  getUserToken,
  resolveStoredFrontendRole,
  type ActionBlockedInfo,
  type AuthUser,
} from '../../lib/api';
import { translations } from '../../lib/i18n';
import { useLanguage } from '../../lib/useLanguage';
import ActionBlockedCard from '../components/ActionBlockedCard';
import ActionFeedback from '../components/ActionFeedback';
import ConfirmActionModal from '../components/ConfirmActionModal';
import AppNavbar from '../components/AppNavbar';
import { DEFAULT_PRICE_PER_KG_USD } from '../../lib/pricing';

type TripStatus =
  | 'draft'
  | 'published'
  | 'matched'
  | 'booked'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | string;

type TripItem = {
  id: string;
  travelerId?: string;
  departureCountry?: string;
  departureCity?: string;
  arrivalCountry?: string;
  arrivalCity?: string;
  departureDate?: string;
  arrivalDate?: string;
  availableWeightKg?: number;
  pricePerKgUsd?: number;
  pricePerKgLocal?: number;
  pricePerKgCurrency?: string;
  paymentCurrency?: string;
  status?: TripStatus;
  notes?: string;
  createdAt?: string;
  traveler?: {
    id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
  };
};

const PRICING_CURRENCY = 'USD';

type Language = 'fr' | 'en';

function normalizeTrips(data: unknown): TripItem[] {
  if (Array.isArray(data)) {
    return data as TripItem[];
  }

  if (
    typeof data === 'object' &&
    data !== null &&
    'items' in data &&
    Array.isArray((data as { items: unknown }).items)
  ) {
    return (data as { items: TripItem[] }).items;
  }

  if (
    typeof data === 'object' &&
    data !== null &&
    'data' in data &&
    Array.isArray((data as { data: unknown }).data)
  ) {
    return (data as { data: TripItem[] }).data;
  }

  return [];
}

function belongsToUser(trip: TripItem, user: AuthUser | null) {
  if (!user?.id || resolveStoredFrontendRole(user, getUserToken()) !== 'traveler') return false;

  return trip.travelerId === user.id || trip.traveler?.id === user.id;
}

function getStatusLabel(status: string | undefined, language: Language) {
  const value = status ?? 'unknown';

  const fr: Record<string, string> = {
    draft: 'Brouillon',
    published: 'Publié',
    matched: 'Trajet associé',
    booked: 'Réservé',
    in_progress: 'En cours',
    completed: 'Terminé',
    cancelled: 'Annulé',
    unknown: 'Inconnu',
  };

  const en: Record<string, string> = {
    draft: 'Draft',
    published: 'Published',
    matched: 'Matched',
    booked: 'Booked',
    in_progress: 'In progress',
    completed: 'Completed',
    cancelled: 'Cancelled',
    unknown: 'Unknown',
  };

  return language === 'en' ? en[value] ?? value : fr[value] ?? value;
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

function formatMoney(value?: number, language: Language = 'fr') {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '—';
  }

  const locale = language === 'en' ? 'en-US' : 'fr-FR';

  return `${value.toLocaleString(locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} ${PRICING_CURRENCY}`;
}

function getTripPricePerKgUsd(trip: TripItem) {
  const directUsdPrice = Number(trip.pricePerKgUsd ?? 0);

  if (Number.isFinite(directUsdPrice) && directUsdPrice > 0) {
    return directUsdPrice;
  }

  const currency = trip.pricePerKgCurrency ?? trip.paymentCurrency;
  const localPrice = Number(trip.pricePerKgLocal ?? 0);

  if (
    currency === PRICING_CURRENCY &&
    Number.isFinite(localPrice) &&
    localPrice > 0
  ) {
    return localPrice;
  }

  return DEFAULT_PRICE_PER_KG_USD;
}

function getTripRoute(trip: TripItem) {
  const departure = trip.departureCity ?? trip.departureCountry ?? '—';
  const arrival = trip.arrivalCity ?? trip.arrivalCountry ?? '—';

  return `${departure} → ${arrival}`;
}

function getTripCountryRoute(trip: TripItem) {
  const departure = trip.departureCountry ?? '—';
  const arrival = trip.arrivalCountry ?? '—';

  return `${departure} → ${arrival}`;
}

function canDeleteTrip(trip: TripItem) {
  const status = (trip.status ?? '').toLowerCase();

  return !['booked', 'in_progress', 'completed', 'cancelled'].includes(status);
}

function getStatusToneClass(status: string | undefined) {
  const normalized = (status ?? '').toLowerCase();

  if (['completed', 'delivered'].includes(normalized)) return 'trip-status-done';
  if (['cancelled', 'rejected'].includes(normalized)) return 'trip-status-muted';
  if (['matched', 'booked', 'in_progress', 'active'].includes(normalized)) return 'trip-status-active';

  return 'trip-status-pending';
}

export default function TripsPage() {
  const { language } = useLanguage();
  const t = translations[language].trips.list;

  const [user, setUser] = useState<AuthUser | null>(null);
  const [trips, setTrips] = useState<TripItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [deleteLoadingId, setDeleteLoadingId] = useState('');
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

  const visibleTrips = useMemo(
    () => trips.filter((trip) => belongsToUser(trip, user)),
    [trips, user],
  );

  useEffect(() => {
    async function loadTrips() {
      const currentToken = getUserToken();
      const profile = getUserProfile();

      if (!currentToken) {
        window.location.href = '/login';
        return;
      }

      setUser(profile);

      const tl = translations[language].trips.list;

      let roleBlocked: ActionBlockedInfo | null = null;
      const accountBlocked = getActionBlockedFromUser(profile);

      if (accountBlocked) {
        roleBlocked = accountBlocked;
      } else if (profile && resolveStoredFrontendRole(profile, getUserToken()) !== 'traveler') {
        roleBlocked = {
          code: 'TRAVELER_ROLE_REQUIRED',
          status: profile.accountStatus,
          title: tl.travelerOnlyTitle,
          message: tl.travelerOnlyMessage,
          href: '/account',
          primaryAction: {
            label: tl.travelerOnlyPrimary,
            href: '/account',
            variant: 'primary',
          },
          secondaryAction: {
            label: tl.travelerOnlySecondary,
            href: '/bookings',
            variant: 'secondary',
          },
        };
      } else if (
        resolveStoredFrontendRole(profile, getUserToken()) === 'traveler' &&
        profile?.isKycVerified !== true
      ) {
        roleBlocked = {
          code: 'TRAVELER_KYC_REQUIRED',
          status: profile?.accountStatus,
          title: tl.kycTitle,
          message: tl.kycMessage,
          action: 'GO_TO_KYC',
          href: '/kyc',
          primaryAction: {
            label: tl.kycPrimary,
            href: '/kyc',
            variant: 'primary',
          },
          secondaryAction: {
            label: tl.kycSecondary,
            href: '/account',
            variant: 'secondary',
          },
        };
      }

      setBlocked(roleBlocked);
      setLoading(true);
      setError('');
      setSuccess('');

      if (roleBlocked?.code === 'TRAVELER_ROLE_REQUIRED') {
        setTrips([]);
        setLoading(false);
        return;
      }

      try {
        const data = await apiJson<unknown>('/trips', {
          method: 'GET',
          token: currentToken,
        });

        setTrips(normalizeTrips(data));
      } catch (err) {
        const blockedInfo = getActionBlockedFromError(err);

        if (blockedInfo) {
          setBlocked(blockedInfo);
          setError('');
        } else {
          setError(
            getFriendlyApiErrorMessage(err, tl.errorLoad),
          );
        }
      } finally {
        setLoading(false);
      }
    }

    loadTrips();
  }, [language]);

  async function deleteTrip(trip: TripItem) {
    const currentToken = getUserToken();
    const tl = translations[language].trips.list;

    const accountBlocked = getActionBlockedFromUser(user);

    if (accountBlocked) {
      setBlocked(accountBlocked);
      setError('');
      return;
    }

    if (!canDeleteTrip(trip)) {
      setError(tl.errorCannotDelete);
      return;
    }

    const confirmed = await askForConfirmation({
      title: tl.deleteTitle,
      message: tl.deleteMessage,
      confirmLabel: tl.deleteConfirm,
      cancelLabel: tl.deleteCancel,
      tone: 'danger',
    });

    if (!confirmed) return;

    setDeleteLoadingId(trip.id);
    setError('');
    setSuccess('');

    try {
      await apiJson(`/trips/${trip.id}`, {
        method: 'DELETE',
        token: currentToken,
      });

      setTrips((current) => current.filter((item) => item.id !== trip.id));
      setSuccess(tl.deleteSuccess);
    } catch (err) {
      const blockedInfo = getActionBlockedFromError(err);

      if (blockedInfo) {
        setBlocked(blockedInfo);
        setError('');
      } else {
        setError(
          getFriendlyApiErrorMessage(err, tl.errorDelete),
        );
      }
    } finally {
      setDeleteLoadingId('');
    }
  }

  return (
    <main className="account-page trips-list-page" data-coligo-no-translate>
      <AppNavbar subtitle={t.navSubtitle} />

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
          <span className="eyebrow">{t.eyebrow}</span>

          <h1>{t.title}</h1>

          <p>{t.description}</p>

          <div className="account-hero-actions">
            {blocked?.primaryAction ? (
              <Link href={blocked.primaryAction.href} className="btn primary">
                {blocked.primaryAction.label}
              </Link>
            ) : (
              <Link href="/trips/new" className="btn primary">
                {t.publishTrip}
              </Link>
            )}

            <Link href="/bookings" className="btn secondary">
              {t.viewBookings}
            </Link>
          </div>
        </div>

        <div className="account-profile-card">
          <span>{t.publishedCount}</span>

          <strong>{visibleTrips.length}</strong>

          <p>{t.publishedNote}</p>
        </div>
      </section>

      <section className="parcels-section trips-section">
        {loading ? (
          <div className="account-loading">{t.loading}</div>
        ) : null}

        <ActionBlockedCard blocked={blocked} />

        <ActionFeedback type="error" message={error} onDismiss={() => setError('')} />
        <ActionFeedback type="success" message={success} onDismiss={() => setSuccess('')} />

        {!loading && !error && visibleTrips.length === 0 ? (
          <div className="empty-state-card">
            <h2>{t.emptyTitle}</h2>

            <p>{t.emptyDescription}</p>

            <div className="empty-state-actions">
              {blocked?.primaryAction ? (
                <Link href={blocked.primaryAction.href} className="btn primary">
                  {blocked.primaryAction.label}
                </Link>
              ) : (
                <Link href="/trips/new" className="btn primary">
                  {t.publishTrip}
                </Link>
              )}

              <Link href="/account" className="btn secondary">
                {t.backToAccount}
              </Link>
            </div>
          </div>
        ) : null}

        {!loading && !error && visibleTrips.length > 0 ? (
          <div className="parcels-list">
            {visibleTrips.map((trip) => (
              <article className="parcel-list-card trip-list-card" key={trip.id}>
                <div className="trips-card-header">
                  <div className="parcel-list-main">
                    <span className={`account-card-label ${getStatusToneClass(trip.status)}`}>
                      {getStatusLabel(trip.status, language)}
                    </span>

                    <h2>{getTripRoute(trip)}</h2>

                    <p>{getTripCountryRoute(trip)}</p>
                  </div>

                  <span className="trips-card-date">{formatDate(trip.createdAt, language)}</span>
                </div>

                <div className="parcel-list-details trip-list-details">
                  <div>
                    <span>{t.cardDeparture}</span>
                    <strong>{formatDate(trip.departureDate, language)}</strong>
                  </div>

                  <div>
                    <span>{t.cardArrival}</span>
                    <strong>{formatDate(trip.arrivalDate, language)}</strong>
                  </div>

                  <div>
                    <span>{t.cardCapacity}</span>
                    <strong>
                      {typeof trip.availableWeightKg === 'number'
                        ? `${trip.availableWeightKg} kg`
                        : '—'}
                    </strong>
                  </div>

                  <div>
                    <span>{t.cardRate}</span>
                    <strong>
                      {formatMoney(getTripPricePerKgUsd(trip), language)}/kg
                    </strong>
                  </div>
                </div>

                {trip.notes ? (
                  <div className="parcel-list-description">
                    <span>{t.cardNotes}</span>
                    <p>{trip.notes}</p>
                  </div>
                ) : null}

                {canDeleteTrip(trip) ? (
                  <div className="parcel-list-actions trips-card-actions">
                    {(trip.status ?? '').toLowerCase() === 'published' ? (
                      <Link
                        href={`/matching?tripId=${trip.id}`}
                        className="btn primary"
                      >
                        {language === 'en'
                          ? 'Compatible parcels'
                          : 'Colis compatibles'}
                      </Link>
                    ) : null}

                    <Link href={`/trips/${trip.id}/edit`} className="btn secondary">
                      {t.edit}
                    </Link>

                    <button
                      type="button"
                      className="btn danger"
                      disabled={deleteLoadingId === trip.id}
                      onClick={() => deleteTrip(trip)}
                    >
                      {deleteLoadingId === trip.id ? t.deleting : t.delete}
                    </button>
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
