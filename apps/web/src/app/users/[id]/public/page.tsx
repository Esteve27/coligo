'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { apiJson, getUserToken } from '../../../../lib/api';
import AppNavbar from '../../../components/AppNavbar';
import { type Language } from '../../../../lib/i18n';
import { useLanguage } from '../../../../lib/useLanguage';

type PublicReview = {
  id?: string;
  bookingId?: string;
  reviewerId?: string;
  targetUserId?: string;
  rating?: number;
  comment?: string;
  type?: string;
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
  isEmailVerified?: boolean;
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

type ParcelItem = {
  id: string;
  title?: string;
  category?: string;
  description?: string;
  status?: string;
  weightKg?: number;
  declaredValueLocal?: number;
  declaredValueCurrency?: string;
  departureCountry?: string;
  departureCity?: string;
  arrivalCountry?: string;
  arrivalCity?: string;
  createdAt?: string;
  sender?: {
    id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
  };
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

function getDisplayName(profile?: PublicUserProfile | null, language: Language = 'fr') {
  const fullName = `${profile?.firstName ?? ''} ${profile?.lastName ?? ''}`.trim();

  return fullName || (language === 'en' ? 'ColiTrip user' : 'Utilisateur ColiTrip');
}

function getTrustLevelLabel(level?: string, language: Language = 'fr') {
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

function formatDate(value?: string, language: Language = 'fr') {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString(language === 'en' ? 'en-CA' : 'fr-CA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatMoney(value?: number, currency = 'USD', language: Language = 'fr') {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';

  return `${value.toLocaleString(language === 'en' ? 'en-CA' : 'fr-CA', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} ${currency}`;
}

function formatTripRoute(trip: TripItem, language: Language = 'fr') {
  const departure =
    trip.departureCity ??
    trip.departureAirport ??
    trip.departureCountry ??
    (language === 'en' ? 'Departure' : 'Départ');

  const arrival =
    trip.arrivalCity ??
    trip.arrivalAirport ??
    trip.arrivalCountry ??
    (language === 'en' ? 'Arrival' : 'Arrivée');

  return `${departure} → ${arrival}`;
}

function formatParcelRoute(parcel: ParcelItem, language: Language = 'fr') {
  const departure =
    parcel.departureCity ??
    parcel.departureCountry ??
    (language === 'en' ? 'Departure' : 'Départ');

  const arrival =
    parcel.arrivalCity ??
    parcel.arrivalCountry ??
    (language === 'en' ? 'Arrival' : 'Arrivée');

  return `${departure} → ${arrival}`;
}

function getRatingText(profile?: PublicUserProfile | null, language: Language = 'fr') {
  const averageRating = Number(profile?.reputation?.averageRating ?? 0);
  const reviewCount = Number(profile?.reputation?.reviewCount ?? 0);

  if (!reviewCount || !Number.isFinite(averageRating)) {
    return language === 'en' ? 'No reviews' : 'Aucun avis';
  }

  const reviewWord =
    language === 'en'
      ? reviewCount === 1 ? 'review' : 'reviews'
      : reviewCount === 1 ? 'avis' : 'avis';

  return `${averageRating.toFixed(1)} / 5 · ${reviewCount} ${reviewWord}`;
}

function RatingStars({ rating, language = 'fr' }: { rating?: number; language?: Language }) {
  const safeRating = Number.isFinite(Number(rating)) ? Number(rating) : 0;
  const rounded = Math.round(safeRating);

  return (
    <span
      className="marketplace-stars public-profile-stars"
      aria-label={`${safeRating.toFixed(1)} ${language === 'en' ? 'out of' : 'sur'} 5`}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <span className={star <= rounded ? 'active' : ''} key={star}>
          ★
        </span>
      ))}
    </span>
  );
}

export default function PublicUserProfilePage() {
  const params = useParams<{ id: string }>();
  const userId = params?.id;

  const { language } = useLanguage();

  const [profile, setProfile] = useState<PublicUserProfile | null>(null);
  const [reviews, setReviews] = useState<PublicReview[]>([]);
  const [trips, setTrips] = useState<TripItem[]>([]);
  const [parcels, setParcels] = useState<ParcelItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const averageRating = Number(profile?.reputation?.averageRating ?? 0);
  const reviewCount = Number(profile?.reputation?.reviewCount ?? reviews.length);

  const userTrips = useMemo(() => {
    return trips.filter((trip) => trip.traveler?.id === userId);
  }, [trips, userId]);

  const userParcels = useMemo(() => {
    return parcels.filter((parcel) => parcel.sender?.id === userId);
  }, [parcels, userId]);

  useEffect(() => {
    async function loadPublicProfile() {
      const token = getUserToken();

      if (!token) {
        window.location.href = '/login';
        return;
      }

      if (!userId) {
        setError('profile_not_found');
        setLoading(false);
        return;
      }

      setLoading(true);
      setError('');

      try {
        const [profileData, reviewsData, tripsData, parcelsData] =
          await Promise.all([
            apiJson<PublicUserProfile>(`/users/public-profile/${userId}`, {
              method: 'GET',
              token,
            }),
            apiJson<unknown>(`/reviews/users/${userId}`, {
              method: 'GET',
              token,
            }),
            apiJson<unknown>('/trips', {
              method: 'GET',
              token,
            }),
            apiJson<unknown>('/parcels', {
              method: 'GET',
              token,
            }),
          ]);

        setProfile(profileData);
        setReviews(normalizeList<PublicReview>(reviewsData));
        setTrips(normalizeList<TripItem>(tripsData));
        setParcels(normalizeList<ParcelItem>(parcelsData));
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'profile_load_error',
        );
      } finally {
        setLoading(false);
      }
    }

    loadPublicProfile();
  }, [userId]);

  function translateError(key: string) {
    if (key === 'profile_not_found') {
      return language === 'en' ? 'Profile not found.' : 'Profil introuvable.';
    }
    if (key === 'profile_load_error') {
      return language === 'en'
        ? 'Unable to load the public profile.'
        : 'Impossible de charger le profil public.';
    }
    return key;
  }

  return (
    <main className="account-page public-profile-page">
      <AppNavbar subtitle={language === 'en' ? 'Public profile' : 'Profil public'} />

      <section className="account-hero public-profile-hero">
        <div>
          <span className="eyebrow">
            {language === 'en' ? 'PUBLIC PROFILE' : 'PROFIL PUBLIC'}
          </span>

          <h1>{getDisplayName(profile, language)}</h1>

          <p>
            {language === 'en'
              ? "View this user's reputation, received reviews, trust level and public activity on ColiTrip."
              : 'Consultez la réputation, les avis reçus, le niveau de confiance et l\'activité publique de cet utilisateur sur ColiTrip.'}
          </p>
        </div>

        <div className="account-profile-card">
          {/* Compte unique (PHASE 64-G) : badge neutre — pas de « type de compte »
              voyageur/expéditeur sur le profil public. */}
          <span>{language === 'en' ? 'ColiTrip member' : 'Membre ColiTrip'}</span>
          <strong>{getTrustLevelLabel(profile?.trustLevel, language)}</strong>
          <p>
            {language === 'en' ? 'Trust score' : 'Score de confiance'} : {profile?.trustScore ?? 50}/100
          </p>
        </div>
      </section>

      {loading ? (
        <div className="account-loading">
          {language === 'en' ? 'Loading public profile...' : 'Chargement du profil public...'}
        </div>
      ) : null}

      {error ? <p className="form-error">{translateError(error)}</p> : null}

      {!loading && !error && profile ? (
        <>
          <section className="public-profile-summary-grid">
            <article className="public-profile-summary-card primary">
              <span>{language === 'en' ? 'Average rating' : 'Note moyenne'}</span>
              <strong>{reviewCount > 0 ? averageRating.toFixed(1) : '—'}</strong>
              <p>{getRatingText(profile, language)}</p>
              <RatingStars rating={averageRating} language={language} />
            </article>

            <article className="public-profile-summary-card">
              <span>{language === 'en' ? 'Trust level' : 'Niveau de confiance'}</span>
              <strong>{getTrustLevelLabel(profile.trustLevel, language)}</strong>
              <p>{profile.trustScore ?? 50}/100</p>
              <div className={getTrustBadgeClass(profile.trustLevel)}>
                {getTrustLevelLabel(profile.trustLevel, language)}
              </div>
            </article>

            <article className="public-profile-summary-card">
              <span>{language === 'en' ? 'Verification' : 'Vérification'}</span>
              <strong>
                {profile.isKycVerified
                  ? (language === 'en' ? 'KYC verified' : 'Vérification KYC validée')
                  : (language === 'en' ? 'KYC not verified' : 'KYC non vérifié')}
              </strong>
              <p>
                Email :{' '}
                {profile.isEmailVerified
                  ? (language === 'en' ? 'verified' : 'vérifié')
                  : (language === 'en' ? 'not verified' : 'non vérifié')}
              </p>
            </article>

            <article className="public-profile-summary-card">
              <span>{language === 'en' ? 'Public activity' : 'Activité publique'}</span>
              {/* Compte unique (PHASE 64-G-FIX) : activité totale (trajets +
                  colis), sans dépendre du rôle. */}
              <strong>
                {`${userTrips.length + userParcels.length} ${
                  language === 'en' ? 'listing(s)' : 'publication(s)'
                }`}
              </strong>
              <p>
                {language === 'en'
                  ? 'Based on visible listings in the marketplace.'
                  : 'Basé sur les publications visibles dans la marketplace.'}
              </p>
            </article>
          </section>

          <section className="public-profile-content-grid">
            <article className="public-profile-panel">
              <div className="public-profile-section-header">
                <div>
                  <span>{language === 'en' ? 'Reviews received' : 'Avis reçus'}</span>
                  <h2>
                    {reviewCount}{' '}
                    {language === 'en'
                      ? reviewCount === 1 ? 'review' : 'reviews'
                      : 'avis'}
                  </h2>
                </div>
              </div>

              {reviews.length === 0 ? (
                <p className="marketplace-no-review">
                  {language === 'en'
                    ? 'This user has not received any reviews yet.'
                    : "Cet utilisateur n'a pas encore reçu d'avis."}
                </p>
              ) : (
                <div className="public-review-list">
                  {reviews.map((review) => (
                    <div className="public-review-card" key={review.id}>
                      <div>
                        <RatingStars rating={review.rating} language={language} />
                        <strong>{review.rating ?? '—'} / 5</strong>
                      </div>

                      <p>
                        {review.comment || (language === 'en' ? 'No comment.' : 'Avis sans commentaire.')}
                      </p>

                      <span>{formatDate(review.createdAt, language)}</span>
                    </div>
                  ))}
                </div>
              )}
            </article>

            {/* Compte unique (PHASE 64-G-FIX) : les DEUX activités publiques sont
                affichées pour tout profil — trajets ET colis — sans dépendre de
                profile.role. */}
            <article className="public-profile-panel">
              <div className="public-profile-activity-block">
                <div className="public-profile-section-header">
                  <div>
                    <span>{language === 'en' ? 'Published trips' : 'Trajets publiés'}</span>
                    <h2>
                      {`${userTrips.length} ${language === 'en' ? 'trip(s)' : 'trajet(s)'}`}
                    </h2>
                  </div>
                </div>

                {userTrips.length === 0 ? (
                  <p className="marketplace-no-review">
                    {language === 'en'
                      ? 'No public trips yet.'
                      : 'Aucun trajet public pour le moment.'}
                  </p>
                ) : (
                  <div className="public-activity-list">
                    {userTrips.slice(0, 5).map((trip) => (
                      <div className="public-activity-card" key={trip.id}>
                        <strong>{formatTripRoute(trip, language)}</strong>
                        <p>
                          {trip.departureCountry ?? (language === 'en' ? 'Departure country' : 'Pays de départ')} →{' '}
                          {trip.arrivalCountry ?? (language === 'en' ? 'Arrival country' : "Pays d'arrivée")}
                        </p>
                        <span>
                          {Number(trip.availableWeightKg ?? 0).toFixed(2)} kg ·{' '}
                          {trip.pricePerKgUsd ?? 20} USD/kg
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="public-profile-activity-block">
                <div className="public-profile-section-header">
                  <div>
                    <span>{language === 'en' ? 'Published parcels' : 'Colis publiés'}</span>
                    <h2>
                      {`${userParcels.length} ${language === 'en' ? 'parcel(s)' : 'colis'}`}
                    </h2>
                  </div>
                </div>

                {userParcels.length === 0 ? (
                  <p className="marketplace-no-review">
                    {language === 'en'
                      ? 'No public parcels yet.'
                      : 'Aucun colis public pour le moment.'}
                  </p>
                ) : (
                  <div className="public-activity-list">
                    {userParcels.slice(0, 5).map((parcel) => (
                      <div className="public-activity-card" key={parcel.id}>
                        <strong>
                          {parcel.title ?? (language === 'en' ? 'Untitled parcel' : 'Colis sans titre')}
                        </strong>
                        <p>{formatParcelRoute(parcel, language)}</p>
                        <span>
                          {parcel.weightKg ?? '—'} kg ·{' '}
                          {formatMoney(
                            parcel.declaredValueLocal,
                            parcel.declaredValueCurrency ?? 'USD',
                            language,
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </article>
          </section>

          <section className="public-profile-actions">
            <Link href="/travelers" className="btn secondary">
              {language === 'en' ? 'View travelers' : 'Voir les voyageurs'}
            </Link>

            <Link href="/senders" className="btn secondary">
              {language === 'en' ? 'View senders' : 'Voir les expéditeurs'}
            </Link>

            <Link href="/bookings" className="btn primary">
              {language === 'en' ? 'My bookings' : 'Mes réservations'}
            </Link>
          </section>
        </>
      ) : null}
    </main>
  );
}
