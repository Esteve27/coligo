'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  apiJson,
  getUserProfile,
  getUserToken,
  type AuthUser,
} from '../../lib/api';
import AppNavbar from '../components/AppNavbar';
import { type Language } from '../../lib/i18n';
import { useLanguage } from '../../lib/useLanguage';

type PublicReview = {
  id?: string;
  rating?: number;
  comment?: string;
  createdAt?: string;
};

type PublicUserProfile = {
  id: string;
  firstName?: string;
  lastName?: string;
  role?: string;
  country?: string;
  city?: string;
  trustScore?: number;
  trustLevel?: string;
  isKycVerified?: boolean;
  reputation?: {
    averageRating?: number;
    reviewCount?: number;
    latestReviews?: PublicReview[];
  };
};

type TripItem = {
  id: string;
  status?: string;
  departureCountry?: string;
  departureCity?: string;
  departureAirport?: string;
  arrivalCountry?: string;
  arrivalCity?: string;
  arrivalAirport?: string;
  departureDate?: string;
  arrivalDate?: string;
  availableWeightKg?: number;
  pricePerKgUsd?: number;
  traveler?: {
    id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
  };
};

type ProfilesByUserId = Record<string, PublicUserProfile>;

function tr(language: Language, fr: string, en: string) {
  return language === 'fr' ? fr : en;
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

function normalizeText(value?: string) {
  return (value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim();
}

function isActiveTrip(trip: TripItem) {
  const status = normalizeText(trip.status);
  const availableWeightKg = Number(trip.availableWeightKg ?? 0);

  if (!Number.isFinite(availableWeightKg) || availableWeightKg <= 0) {
    return false;
  }

  return ![
    'cancelled',
    'completed',
    'deleted',
    'in_progress',
  ].includes(status);
}

function tripMatchesSenderCountry(trip: TripItem, user: AuthUser | null) {
  const userCountry = normalizeText(user?.country);

  const departureCountry = normalizeText(trip.departureCountry);
  const arrivalCountry = normalizeText(trip.arrivalCountry);

  if (!userCountry) return true;

  return departureCountry === userCountry || arrivalCountry === userCountry;
}

function getTravelerName(trip: TripItem, profile?: PublicUserProfile) {
  const profileName = `${profile?.firstName ?? ''} ${profile?.lastName ?? ''}`.trim();

  if (profileName) return profileName;

  const firstName = trip.traveler?.firstName ?? '';
  const lastName = trip.traveler?.lastName ?? '';
  const fullName = `${firstName} ${lastName}`.trim();

  return fullName || trip.traveler?.email || '—';
}

function formatDate(value: string | undefined, language: Language) {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString(language === 'fr' ? 'fr-CA' : 'en-CA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatRoute(trip: TripItem, language: Language) {
  const departure =
    trip.departureCity ??
    trip.departureAirport ??
    trip.departureCountry ??
    tr(language, 'Départ', 'Departure');

  const arrival =
    trip.arrivalCity ??
    trip.arrivalAirport ??
    trip.arrivalCountry ??
    tr(language, 'Arrivée', 'Arrival');

  return `${departure} → ${arrival}`;
}

function getTrustLevelLabel(level: string | undefined, language: Language) {
  const labels: Record<string, { fr: string; en: string }> = {
    bronze: { fr: 'Bronze', en: 'Bronze' },
    silver: { fr: 'Argent', en: 'Silver' },
    gold: { fr: 'Or', en: 'Gold' },
    platinum: { fr: 'Platine', en: 'Platinum' },
    diamond: { fr: 'Diamant', en: 'Diamond' },
  };

  return labels[level ?? 'bronze']?.[language] ?? level ?? 'Bronze';
}

function getTrustBadgeClass(level?: string) {
  const value = level ?? 'bronze';

  if (value === 'diamond' || value === 'platinum') {
    return 'marketplace-trust-badge excellent';
  }

  if (value === 'gold') {
    return 'marketplace-trust-badge gold';
  }

  if (value === 'silver') {
    return 'marketplace-trust-badge silver';
  }

  return 'marketplace-trust-badge bronze';
}

function getRatingText(profile: PublicUserProfile | undefined, language: Language) {
  const averageRating = Number(profile?.reputation?.averageRating ?? 0);
  const reviewCount = Number(profile?.reputation?.reviewCount ?? 0);

  if (!reviewCount || !Number.isFinite(averageRating)) {
    return tr(language, 'Aucun avis', 'No reviews');
  }

  return `${averageRating.toFixed(1)} / 5 · ${reviewCount} ${tr(language, 'avis', 'reviews')}`;
}

function RatingStars({ rating, language }: { rating?: number; language: Language }) {
  const safeRating = Number.isFinite(Number(rating)) ? Number(rating) : 0;
  const rounded = Math.round(safeRating);

  return (
    <span className="marketplace-stars" aria-label={`${safeRating.toFixed(1)} ${language === 'fr' ? 'sur' : 'out of'} 5`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <span
          className={star <= rounded ? 'active' : ''}
          key={star}
        >
          ★
        </span>
      ))}
    </span>
  );
}

function MarketplaceReputation({
  profile,
  fallbackName,
  language,
}: {
  profile?: PublicUserProfile;
  fallbackName: string;
  language: Language;
}) {
  const reviewCount = Number(profile?.reputation?.reviewCount ?? 0);
  const averageRating = Number(profile?.reputation?.averageRating ?? 0);
  const latestReviews = profile?.reputation?.latestReviews ?? [];

  return (
    <div className="marketplace-reputation-card">
      <div className="marketplace-reputation-header">
        <div>
          <span>{tr(language, 'Profil public', 'Public profile')}</span>
          <strong>{fallbackName}</strong>
        </div>

        <div className={getTrustBadgeClass(profile?.trustLevel)}>
          {getTrustLevelLabel(profile?.trustLevel, language)}
        </div>
      </div>

      <div className="marketplace-rating-row">
        <RatingStars rating={averageRating} language={language} />

        <strong>{getRatingText(profile, language)}</strong>
      </div>

      <div className="marketplace-trust-row">
        <span>{tr(language, 'Score de confiance', 'Trust score')}</span>
        <strong>{profile?.trustScore ?? 50}/100</strong>

        {profile?.isKycVerified ? (
          <em>{tr(language, 'Identité vérifiée', 'Identity verified')}</em>
        ) : (
          <em className="muted">{tr(language, 'KYC non vérifié', 'KYC not verified')}</em>
        )}
      </div>

      {reviewCount > 0 && latestReviews.length > 0 ? (
        <div className="marketplace-review-preview">
          {latestReviews.slice(0, 2).map((review) => (
            <p key={review.id}>
              <strong>{review.rating ?? '—'} ★</strong>
              {review.comment ? ` — ${review.comment}` : tr(language, ' — Avis sans commentaire', ' — Review without comment')}
            </p>
          ))}
        </div>
      ) : (
        <p className="marketplace-no-review">
          {tr(language, 'Aucun avis reçu pour le moment.', 'No reviews received yet.')}
        </p>
      )}
    </div>
  );
}

export default function TravelersPage() {
  const { language } = useLanguage();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [trips, setTrips] = useState<TripItem[]>([]);
  const [profilesByUserId, setProfilesByUserId] = useState<ProfilesByUserId>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const visibleTrips = useMemo(() => {
    const activeTrips = trips.filter(isActiveTrip);
    const matchedTrips = activeTrips.filter((trip) =>
      tripMatchesSenderCountry(trip, user),
    );

    return matchedTrips.length > 0 ? matchedTrips : activeTrips;
  }, [trips, user]);

  async function loadPublicProfiles(loadedTrips: TripItem[], token: string) {
    const travelerIds = Array.from(
      new Set(
        loadedTrips
          .map((trip) => trip.traveler?.id)
          .filter(Boolean),
      ),
    ) as string[];

    if (travelerIds.length === 0) {
      setProfilesByUserId({});
      return;
    }

    const entries = await Promise.all(
      travelerIds.map(async (travelerId) => {
        try {
          const profile = await apiJson<PublicUserProfile>(
            `/users/public-profile/${travelerId}`,
            {
              method: 'GET',
              token,
            },
          );

          return [travelerId, profile] as const;
        } catch {
          return null;
        }
      }),
    );

    setProfilesByUserId(
      Object.fromEntries(entries.filter(Boolean) as [string, PublicUserProfile][]),
    );
  }

  useEffect(() => {
    async function loadTrips() {
      const token = getUserToken();
      const profile = getUserProfile();

      if (!token) {
        window.location.href = '/login';
        return;
      }

      setUser(profile);
      setLoading(true);
      setError('');

      try {
        const data = await apiJson<unknown>('/trips', {
          method: 'GET',
          token,
        });

        const loadedTrips = normalizeList<TripItem>(data);

        setTrips(loadedTrips);

        await loadPublicProfiles(loadedTrips, token);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : tr(language, 'Impossible de charger les voyageurs.', 'Unable to load travelers.'),
        );
      } finally {
        setLoading(false);
      }
    }

    loadTrips();
  }, [language]);

  return (
    <main className="account-page marketplace-page travelers-marketplace-page" data-coligo-no-translate>
      <AppNavbar subtitle={tr(language, 'Trouver des voyageurs', 'Find travelers')} />

      <section className="account-hero">
        <div>
          <span className="eyebrow">{tr(language, 'VOYAGEURS', 'TRAVELERS')}</span>

          <h1>{tr(language, 'Trouvez un voyageur.', 'Find a traveler.')}</h1>

          <p>
            {tr(
              language,
              'Consultez les trajets disponibles dans votre pays, puis sélectionnez un voyageur fiable pour transporter votre colis.',
              'Browse available trips in your country, then choose a reliable traveler to transport your parcel.',
            )}
          </p>
        </div>

        <div className="account-profile-card">
          <span>{tr(language, 'Trajets disponibles', 'Available trips')}</span>
          <strong>{visibleTrips.length}</strong>
          <p>
            {tr(language, 'Les trajets liés à votre pays sont affichés en priorité.', 'Trips related to your country are shown first.')}
          </p>
        </div>
      </section>

      <section className="parcels-section">
        {loading ? (
          <div className="account-loading">{tr(language, 'Chargement des voyageurs...', 'Loading travelers...')}</div>
        ) : null}

        {error ? <p className="form-error">{error}</p> : null}

        {!loading && !error && visibleTrips.length === 0 ? (
          <div className="empty-state-card">
            <h2>{tr(language, 'Aucun voyageur disponible.', 'No travelers available.')}</h2>

            <p>
              {tr(
                language,
                'Aucun voyageur n’a encore publié de trajet lié à votre pays.',
                'No traveler has published a trip related to your country yet.',
              )}
            </p>

            <div className="empty-state-actions">
              <Link href="/parcels/new" className="btn primary">
                {tr(language, 'Envoyer un colis', 'Send a parcel')}
              </Link>
              <Link href="/account" className="btn secondary">
                {tr(language, 'Retour à mon espace', 'Back to my account')}
              </Link>
            </div>
          </div>
        ) : null}

        {!loading && !error && visibleTrips.length > 0 ? (
          <div className="parcels-list">
            {visibleTrips.map((trip) => {
              const travelerId = trip.traveler?.id ?? '';
              const profile = travelerId ? profilesByUserId[travelerId] : undefined;
              const travelerName = getTravelerName(trip, profile);

              return (
                <article
                  className="parcel-list-card marketplace-card"
                  key={trip.id}
                >
                  <span className="account-card-label">{tr(language, 'Voyageur', 'Traveler')}</span>

                  <div className="parcel-list-main">
                    <h2>{formatRoute(trip, language)}</h2>

                    <p>
                      {trip.departureCountry ?? tr(language, 'Pays de départ', 'Departure country')} →{' '}
                      {trip.arrivalCountry ?? tr(language, 'Pays d’arrivée', 'Arrival country')}
                    </p>
                  </div>

                  <MarketplaceReputation
                    profile={profile}
                    fallbackName={travelerName}
                    language={language}
                  />

                  <div className="parcel-list-details trip-list-details">
                    <div>
                      <span>{tr(language, 'Voyageur', 'Traveler')}</span>
                      <strong>{travelerName}</strong>
                    </div>

                    <div>
                      <span>{tr(language, 'Capacité restante', 'Remaining capacity')}</span>
                      <strong>{Number(trip.availableWeightKg ?? 0).toFixed(2)} kg</strong>
                    </div>

                    <div>
                      <span>{tr(language, 'Tarif', 'Rate')}</span>
                      <strong>{trip.pricePerKgUsd ?? 20} USD/kg</strong>
                    </div>

                    <div>
                      <span>{tr(language, 'Départ', 'Departure')}</span>
                      <strong>{formatDate(trip.departureDate, language)}</strong>
                    </div>

                    <div>
                      <span>{tr(language, 'Arrivée', 'Arrival')}</span>
                      <strong>{formatDate(trip.arrivalDate, language)}</strong>
                    </div>
                  </div>

                  <div className="parcel-list-actions">
                    {travelerId ? (
                      <Link
                        href={`/users/${travelerId}/public`}
                        className="btn ghost"
                      >
                        {tr(language, 'Voir le profil', 'View profile')}
                      </Link>
                    ) : null}

                    <Link href="/parcels/new" className="btn primary">
                      {tr(language, 'Créer un colis pour ce trajet', 'Create a parcel for this trip')}
                    </Link>

                    <Link href={`/matching?tripId=${trip.id}`} className="btn secondary">
                      {tr(language, 'Voir les compatibilités', 'View matches')}
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        ) : null}
      </section>
    </main>
  );
}