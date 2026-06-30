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
  departureAirport?: string;
  arrivalCountry?: string;
  arrivalCity?: string;
  arrivalAirport?: string;
  createdAt?: string;
  sender?: {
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

function isActiveParcel(parcel: ParcelItem) {
  const status = normalizeText(parcel.status);

  return !['booked', 'cancelled', 'delivered', 'disputed', 'in_transit'].includes(
    status,
  );
}

function getParcelCategoryLabel(category: string | undefined, language: Language) {
  const value = normalizeText(category);
  const key = value.replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

  const labels: Record<string, { fr: string; en: string }> = {
    documents: { fr: 'Documents', en: 'Documents' },
    document: { fr: 'Documents', en: 'Documents' },
    clothes: { fr: 'Vêtements', en: 'Clothing' },
    clothing: { fr: 'Vêtements', en: 'Clothing' },
    vetement: { fr: 'Vêtements', en: 'Clothing' },
    vetements: { fr: 'Vêtements', en: 'Clothing' },
    accessoires: { fr: 'Accessoires', en: 'Accessories' },
    accessories: { fr: 'Accessoires', en: 'Accessories' },
    electronics: { fr: 'Électronique', en: 'Electronics' },
    electronique: { fr: 'Électronique', en: 'Electronics' },
    petit_electronique: { fr: 'Petit électronique', en: 'Small electronics' },
    small_electronics: { fr: 'Petit électronique', en: 'Small electronics' },
    food: { fr: 'Alimentaire', en: 'Food' },
    alimentaire: { fr: 'Alimentaire', en: 'Food' },
    medicine: { fr: 'Médicaments', en: 'Medicine' },
    medicaments: { fr: 'Médicaments', en: 'Medicine' },
    personal_items: { fr: 'Produits personnels', en: 'Personal items' },
    produits_personnels: { fr: 'Produits personnels', en: 'Personal items' },
    other: { fr: 'Autre', en: 'Other' },
    autre: { fr: 'Autre', en: 'Other' },
  };

  return labels[value]?.[language] ?? labels[key]?.[language] ?? category ?? tr(language, 'Colis', 'Parcel');
}

function getSenderName(parcel: ParcelItem, profile?: PublicUserProfile) {
  const profileName = `${profile?.firstName ?? ''} ${profile?.lastName ?? ''}`.trim();

  if (profileName) return profileName;

  const firstName = parcel.sender?.firstName ?? '';
  const lastName = parcel.sender?.lastName ?? '';
  const fullName = `${firstName} ${lastName}`.trim();

  return fullName || parcel.sender?.email || '—';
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

function formatMoney(value?: number, currency = 'USD') {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';

  return `${value.toLocaleString('fr-FR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} ${currency}`;
}

function parcelMatchesTravelerLocation(parcel: ParcelItem, user: AuthUser | null) {
  const userCity = normalizeText(user?.city);
  const userCountry = normalizeText(user?.country);

  const departureCity = normalizeText(parcel.departureCity);
  const arrivalCity = normalizeText(parcel.arrivalCity);
  const departureCountry = normalizeText(parcel.departureCountry);
  const arrivalCountry = normalizeText(parcel.arrivalCountry);

  if (userCity && (departureCity === userCity || arrivalCity === userCity)) {
    return true;
  }

  if (
    userCountry &&
    (departureCountry === userCountry || arrivalCountry === userCountry)
  ) {
    return true;
  }

  return false;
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

export default function SendersPage() {
  const { language } = useLanguage();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [parcels, setParcels] = useState<ParcelItem[]>([]);
  const [profilesByUserId, setProfilesByUserId] = useState<ProfilesByUserId>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const visibleParcels = useMemo(() => {
    const activeParcels = parcels.filter(isActiveParcel);
    const matchedParcels = activeParcels.filter((parcel) =>
      parcelMatchesTravelerLocation(parcel, user),
    );

    return matchedParcels.length > 0 ? matchedParcels : activeParcels;
  }, [parcels, user]);

  async function loadPublicProfiles(loadedParcels: ParcelItem[], token: string) {
    const senderIds = Array.from(
      new Set(
        loadedParcels
          .map((parcel) => parcel.sender?.id)
          .filter(Boolean),
      ),
    ) as string[];

    if (senderIds.length === 0) {
      setProfilesByUserId({});
      return;
    }

    const entries = await Promise.all(
      senderIds.map(async (senderId) => {
        try {
          const profile = await apiJson<PublicUserProfile>(
            `/users/public-profile/${senderId}`,
            {
              method: 'GET',
              token,
            },
          );

          return [senderId, profile] as const;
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
    async function loadParcels() {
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
        const data = await apiJson<unknown>('/parcels', {
          method: 'GET',
          token,
        });

        const loadedParcels = normalizeList<ParcelItem>(data);

        setParcels(loadedParcels);

        await loadPublicProfiles(loadedParcels, token);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : tr(language, 'Impossible de charger les expéditeurs.', 'Unable to load senders.'),
        );
      } finally {
        setLoading(false);
      }
    }

    loadParcels();
  }, [language]);

  return (
    <main className="account-page marketplace-page senders-marketplace-page" data-coligo-no-translate>
      <AppNavbar subtitle={tr(language, 'Trouver des expéditeurs', 'Find senders')} />

      <section className="account-hero">
        <div>
          <span className="eyebrow">{tr(language, 'EXPÉDITEURS', 'SENDERS')}</span>

          <h1>{tr(language, 'Trouvez des expéditeurs.', 'Find senders.')}</h1>

          <p>
            {tr(
              language,
              'Consultez les colis publiés dans votre ville ou votre pays, puis proposez votre service aux expéditeurs les plus fiables.',
              'Browse parcels published in your city or country, then offer your service to the most reliable senders.',
            )}
          </p>
        </div>

        <div className="account-profile-card">
          <span>{tr(language, 'Colis disponibles', 'Available parcels')}</span>
          <strong>{visibleParcels.length}</strong>
          <p>
            {tr(language, 'Les colis compatibles avec votre localisation sont affichés en priorité.', 'Parcels matching your location are shown first.')}
          </p>
        </div>
      </section>

      <section className="parcels-section">
        {loading ? (
          <div className="account-loading">{tr(language, 'Chargement des colis disponibles...', 'Loading available parcels...')}</div>
        ) : null}

        {error ? <p className="form-error">{error}</p> : null}

        {!loading && !error && visibleParcels.length === 0 ? (
          <div className="empty-state-card">
            <h2>{tr(language, 'Aucun colis disponible.', 'No parcels available.')}</h2>

            <p>
              {tr(
                language,
                'Aucun expéditeur n’a encore publié de colis correspondant à votre ville ou votre pays.',
                'No sender has published a parcel matching your city or country yet.',
              )}
            </p>

            <div className="empty-state-actions">
              <Link href="/account" className="btn secondary">
                {tr(language, 'Retour à mon espace', 'Back to my account')}
              </Link>
            </div>
          </div>
        ) : null}

        {!loading && !error && visibleParcels.length > 0 ? (
          <div className="parcels-list">
            {visibleParcels.map((parcel) => {
              const senderId = parcel.sender?.id ?? '';
              const profile = senderId ? profilesByUserId[senderId] : undefined;
              const senderName = getSenderName(parcel, profile);

              return (
                <article
                  className="parcel-list-card marketplace-card"
                  key={parcel.id}
                >
                  <span className="account-card-label">{tr(language, 'Expéditeur', 'Sender')}</span>

                  <div className="parcel-list-main">
                    <h2>{getParcelCategoryLabel(parcel.category, language)}</h2>

                    <p>
                      {parcel.departureCity ?? parcel.departureCountry ?? tr(language, 'Départ', 'Departure')}{' '}
                      → {parcel.arrivalCity ?? parcel.arrivalCountry ?? tr(language, 'Arrivée', 'Arrival')}
                    </p>

                    <p className="booking-parcel-title-line">
                      {tr(language, 'Titre du colis', 'Parcel title')} : {parcel.title ?? tr(language, 'Colis sans titre', 'Untitled parcel')}
                    </p>
                  </div>

                  <MarketplaceReputation
                    profile={profile}
                    fallbackName={senderName}
                    language={language}
                  />

                  <div className="parcel-list-details">
                    <div>
                      <span>{tr(language, 'Expéditeur', 'Sender')}</span>
                      <strong>{senderName}</strong>
                    </div>

                    <div>
                      <span>{tr(language, 'Poids', 'Weight')}</span>
                      <strong>{parcel.weightKg ?? '—'} kg</strong>
                    </div>

                    <div>
                      <span>{tr(language, 'Valeur déclarée', 'Declared value')}</span>
                      <strong>
                        {formatMoney(
                          parcel.declaredValueLocal,
                          parcel.declaredValueCurrency ?? 'USD',
                        )}
                      </strong>
                    </div>

                    <div>
                      <span>{tr(language, 'Publié le', 'Published on')}</span>
                      <strong>{formatDate(parcel.createdAt, language)}</strong>
                    </div>
                  </div>

                  {parcel.description ? (
                    <div className="parcel-list-description">
                      <span>{tr(language, 'Description', 'Description')}</span>
                      <p>{parcel.description}</p>
                    </div>
                  ) : null}

                  <div className="parcel-list-actions">
                    {senderId ? (
                      <Link
                        href={`/users/${senderId}/public`}
                        className="btn ghost"
                      >
                        {tr(language, 'Voir le profil', 'View profile')}
                      </Link>
                    ) : null}

                    <Link
                      href={`/trips/new?parcelId=${parcel.id}`}
                      className="btn primary"
                    >
                      {tr(language, 'Proposer mon service', 'Offer my service')}
                    </Link>

                    <Link href="/bookings" className="btn secondary">
                      {tr(language, 'Mes réservations', 'My bookings')}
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