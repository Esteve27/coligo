'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import {
  apiJson,
  getFriendlyApiErrorMessage,
  getUserProfile,
  getUserToken,
  resolveStoredFrontendRole,
  type AuthUser,
} from '../../lib/api';
import AppNavbar from '../components/AppNavbar';
import { type Language } from '../../lib/i18n';
import { useLanguage } from '../../lib/useLanguage';

type ParcelItem = {
  id: string;
  senderId?: string;
  title?: string;
  category?: string;
  description?: string;
  status?: string;
  weightKg?: number;
  departureCountry?: string;
  departureCity?: string;
  arrivalCountry?: string;
  arrivalCity?: string;
};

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
  notes?: string;
  status?: string;
};

/** Raisons brutes renvoyées par le backend avant construction des libellés. */
type RawMatchReasons = {
  sameDepartureCountry?: boolean;
  sameArrivalCountry?: boolean;
  sameDepartureCity?: boolean;
  sameArrivalCity?: boolean;
  enoughWeight?: boolean;
  acceptedCategory?: boolean;
};

/**
 * Contrat du backend (LOT 42-1). `trip` est présent côté expéditeur,
 * `parcel` côté voyageur. Les champs match* sont additifs.
 */
type MatchSuggestion = {
  trip?: TripItem;
  parcel?: ParcelItem;
  score?: number;
  reasons?: RawMatchReasons;
  matchScore?: number;
  matchReasons?: string[];
  availableWeightKg?: number;
  estimatedPriceUsd?: number | null;
  isCompatible?: boolean;
};

type CreatedBooking = {
  id: string;
};

function normalizeList<T>(data: unknown): T[] {
  if (Array.isArray(data)) {
    return data as T[];
  }

  if (typeof data === 'object' && data !== null) {
    const wrapped = data as { items?: unknown; data?: unknown };

    if (Array.isArray(wrapped.items)) return wrapped.items as T[];
    if (Array.isArray(wrapped.data)) return wrapped.data as T[];
  }

  return [];
}

function tr(language: Language, fr: string, en: string) {
  return language === 'en' ? en : fr;
}

function formatMoney(value?: number | null, language: Language = 'fr') {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '—';
  }

  return `${value.toLocaleString(language === 'en' ? 'en-US' : 'fr-FR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} USD`;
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

function formatWeight(value?: number) {
  return typeof value === 'number' && Number.isFinite(value)
    ? `${value} kg`
    : '—';
}

function formatRoute(
  item?: { departureCity?: string; departureCountry?: string; arrivalCity?: string; arrivalCountry?: string },
) {
  const departure = item?.departureCity || item?.departureCountry || '—';
  const arrival = item?.arrivalCity || item?.arrivalCountry || '—';

  return `${departure} → ${arrival}`;
}

/**
 * Les raisons de compatibilité viennent du backend. `matchReasons` est un tableau
 * de phrases **déjà rédigées en français** côté serveur : on le traite comme un
 * dernier recours uniquement. On privilégie l'objet `reasons` (drapeaux booléens
 * = des « codes ») pour produire un libellé réellement localisé, sans jamais
 * recalculer une compatibilité côté client.
 */
function getMatchReasons(suggestion: MatchSuggestion, language: Language) {
  const reasons = suggestion.reasons;

  if (!reasons) {
    // Aucun code structuré : on retombe sur les phrases serveur (FR) faute de mieux.
    return suggestion.matchReasons ?? [];
  }

  const readable: string[] = [];

  if (reasons.sameDepartureCountry && reasons.sameArrivalCountry) {
    readable.push(
      tr(language, 'Pays compatibles', 'Compatible countries'),
    );
  }

  if (reasons.sameDepartureCity) {
    readable.push(tr(language, 'Même ville de départ', 'Same departure city'));
  }

  if (reasons.sameArrivalCity) {
    readable.push(tr(language, 'Même ville d’arrivée', 'Same arrival city'));
  }

  if (reasons.enoughWeight) {
    readable.push(tr(language, 'Capacité suffisante', 'Enough capacity'));
  }

  if (reasons.acceptedCategory) {
    readable.push(tr(language, 'Catégorie acceptée', 'Category accepted'));
  }

  return readable;
}

function getScore(suggestion: MatchSuggestion) {
  const score = suggestion.matchScore ?? suggestion.score;

  return typeof score === 'number' && Number.isFinite(score) ? score : null;
}

function getScoreClass(score: number | null) {
  if (score === null) return 'matching-score';
  if (score >= 90) return 'matching-score strong';
  if (score >= 75) return 'matching-score good';

  return 'matching-score fair';
}

function MatchingPageContent() {
  const searchParams = useSearchParams();
  const parcelId = searchParams.get('parcelId') ?? '';
  const tripId = searchParams.get('tripId') ?? '';

  const { language } = useLanguage();

  const [user, setUser] = useState<AuthUser | null>(null);
  const [parcel, setParcel] = useState<ParcelItem | null>(null);
  const [trip, setTrip] = useState<TripItem | null>(null);
  const [suggestions, setSuggestions] = useState<MatchSuggestion[]>([]);

  const [loading, setLoading] = useState(true);
  const [bookingLoadingId, setBookingLoadingId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Le mode découle de l'URL : un colis choisi (expéditeur) ou un trajet (voyageur).
  const mode: 'parcel' | 'trip' | 'none' = parcelId
    ? 'parcel'
    : tripId
      ? 'trip'
      : 'none';

  useEffect(() => {
    async function loadSuggestions() {
      const token = getUserToken();
      const profile = getUserProfile();

      if (!token) {
        window.location.href = '/login';
        return;
      }

      setUser(profile);
      setError('');
      setSuccess('');
      setSuggestions([]);
      setParcel(null);
      setTrip(null);

      if (mode === 'none') {
        setLoading(false);
        return;
      }

      setLoading(true);

      try {
        if (mode === 'parcel') {
          // Toutes les règles dures sont appliquées par le backend.
          const data = await apiJson<unknown>(
            `/matching/parcel/${parcelId}/suggestions`,
            { method: 'GET', token },
          );

          const items = normalizeList<MatchSuggestion>(data);

          setSuggestions(items);
          setParcel(items[0]?.parcel ?? null);

          if (!items[0]?.parcel) {
            const parcelsData = await apiJson<unknown>('/parcels', {
              method: 'GET',
              token,
            });

            const parcels = normalizeList<ParcelItem>(parcelsData);

            setParcel(parcels.find((item) => item.id === parcelId) ?? null);
          }
        } else {
          const data = await apiJson<unknown>(
            `/matching/trip/${tripId}/suggestions`,
            { method: 'GET', token },
          );

          setSuggestions(normalizeList<MatchSuggestion>(data));

          const tripsData = await apiJson<unknown>('/trips', {
            method: 'GET',
            token,
          });

          const trips = normalizeList<TripItem>(tripsData);

          setTrip(trips.find((item) => item.id === tripId) ?? null);
        }
      } catch (err) {
        setError(
          getFriendlyApiErrorMessage(
            err,
            tr(
              language,
              'Impossible de charger les correspondances.',
              'Unable to load matches.',
            ),
          ),
        );
      } finally {
        setLoading(false);
      }
    }

    loadSuggestions();
  }, [mode, parcelId, tripId, language]);

  /**
   * Le backend recalcule tous les montants (règles ColiGo) : le client
   * n'envoie que les identifiants, jamais un prix.
   */
  async function createBooking(suggestion: MatchSuggestion) {
    const token = getUserToken();

    const targetParcelId = suggestion.parcel?.id ?? parcel?.id ?? parcelId;
    const targetTripId = suggestion.trip?.id ?? trip?.id ?? tripId;

    if (!token || !targetParcelId || !targetTripId) {
      setError(
        tr(
          language,
          'Impossible de créer la réservation : colis ou trajet manquant.',
          'Unable to create the booking: missing parcel or trip.',
        ),
      );
      return;
    }

    setBookingLoadingId(suggestion.trip?.id ?? suggestion.parcel?.id ?? '');
    setError('');
    setSuccess('');

    try {
      const created = await apiJson<CreatedBooking>('/bookings', {
        method: 'POST',
        token,
        body: {
          parcelId: targetParcelId,
          tripId: targetTripId,
        },
      });

      setSuccess(
        tr(
          language,
          `Réservation créée. Référence : ${created.id.slice(0, 8).toUpperCase()}`,
          `Booking created. Reference: ${created.id.slice(0, 8).toUpperCase()}`,
        ),
      );
    } catch (err) {
      setError(
        getFriendlyApiErrorMessage(
          err,
          tr(
            language,
            'Impossible de créer la réservation.',
            'Unable to create the booking.',
          ),
        ),
      );
    } finally {
      setBookingLoadingId('');
    }
  }

  const role = resolveStoredFrontendRole(user, getUserToken());

  const headerRoute =
    mode === 'parcel' ? formatRoute(parcel ?? undefined) : formatRoute(trip ?? undefined);

  return (
    <main className="account-page matching-page">
      <AppNavbar
        subtitle={tr(language, 'Correspondances', 'Matches')}
      />

      <section className="account-hero">
        <div>
          <span className="eyebrow">
            {tr(language, 'CORRESPONDANCES', 'MATCHES')}
          </span>

          <h1>
            {mode === 'trip'
              ? tr(language, 'Colis compatibles.', 'Compatible parcels.')
              : tr(language, 'Trajets compatibles.', 'Compatible trips.')}
          </h1>

          <p>
            {mode === 'trip'
              ? tr(
                  language,
                  'Les colis affichés respectent la route, le poids disponible et la catégorie acceptée de votre trajet.',
                  'The parcels shown match your trip route, available weight and accepted categories.',
                )
              : tr(
                  language,
                  'Les trajets affichés respectent la route de votre colis, son poids et sa catégorie. La compatibilité est vérifiée par ColiGo.',
                  'The trips shown match your parcel route, weight and category. Compatibility is verified by ColiGo.',
                )}
          </p>
        </div>

        <div className="account-profile-card">
          <span>
            {mode === 'trip'
              ? tr(language, 'Colis compatibles', 'Compatible parcels')
              : tr(language, 'Trajets compatibles', 'Compatible trips')}
          </span>
          <strong>{suggestions.length}</strong>
          <p>{mode === 'none' ? tr(language, 'Aucune sélection', 'Nothing selected') : headerRoute}</p>
        </div>
      </section>

      <section className="matching-section">
        {loading ? (
          <div className="account-loading">
            {tr(
              language,
              'Chargement des correspondances...',
              'Loading matches...',
            )}
          </div>
        ) : null}

        {error ? <p className="form-error">{error}</p> : null}
        {success ? <p className="form-success">{success}</p> : null}

        {!loading && mode === 'none' ? (
          <div className="empty-state-card">
            <h2>
              {tr(
                language,
                'Choisissez un colis ou un trajet.',
                'Select a parcel or a trip.',
              )}
            </h2>

            <p>
              {tr(
                language,
                'Les correspondances sont calculées par ColiGo à partir d’un colis publié ou d’un trajet publié.',
                'Matches are computed by ColiGo from a published parcel or a published trip.',
              )}
            </p>

            <div className="empty-state-actions">
              <Link
                href={role === 'traveler' ? '/trips' : '/parcels'}
                className="btn primary"
              >
                {role === 'traveler'
                  ? tr(language, 'Voir mes trajets', 'View my trips')
                  : tr(language, 'Voir mes colis', 'View my parcels')}
              </Link>

              <Link
                href={role === 'traveler' ? '/parcels' : '/trips'}
                className="btn secondary"
              >
                {role === 'traveler'
                  ? tr(language, 'Voir les colis', 'View parcels')
                  : tr(language, 'Voir les trajets', 'View trips')}
              </Link>
            </div>
          </div>
        ) : null}

        {!loading && mode === 'parcel' && parcel ? (
          <article className="matching-selected-card">
            <span className="account-card-label">
              {tr(language, 'Colis sélectionné', 'Selected parcel')}
            </span>

            <h2>{parcel.title ?? tr(language, 'Colis', 'Parcel')}</h2>
            <p>{formatRoute(parcel)}</p>

            <div className="matching-selected-details">
              <div>
                <span>{tr(language, 'Poids', 'Weight')}</span>
                <strong>{formatWeight(parcel.weightKg)}</strong>
              </div>

              <div>
                <span>{tr(language, 'Catégorie', 'Category')}</span>
                <strong>{parcel.category ?? '—'}</strong>
              </div>
            </div>
          </article>
        ) : null}

        {!loading && mode === 'trip' && trip ? (
          <article className="matching-selected-card">
            <span className="account-card-label">
              {tr(language, 'Trajet sélectionné', 'Selected trip')}
            </span>

            <h2>{formatRoute(trip)}</h2>
            <p>
              {tr(language, 'Départ', 'Departure')} :{' '}
              {formatDate(trip.departureDate, language)}
            </p>

            <div className="matching-selected-details">
              <div>
                <span>{tr(language, 'Capacité restante', 'Remaining capacity')}</span>
                <strong>{formatWeight(trip.availableWeightKg)}</strong>
              </div>

              <div>
                <span>{tr(language, 'Arrivée', 'Arrival')}</span>
                <strong>{formatDate(trip.arrivalDate, language)}</strong>
              </div>
            </div>
          </article>
        ) : null}

        {!loading && !error && mode !== 'none' && suggestions.length === 0 ? (
          <div className="empty-state-card">
            <h2>
              {tr(
                language,
                'Aucune correspondance compatible pour le moment.',
                'No compatible match for now.',
              )}
            </h2>

            <p>
              {mode === 'trip'
                ? tr(
                    language,
                    'Aucun colis compatible avec ce trajet actuellement. Un colis doit suivre la même route, tenir dans la capacité restante et appartenir à une catégorie acceptée.',
                    'No parcel is compatible with this trip right now. A parcel must follow the same route, fit the remaining capacity and belong to an accepted category.',
                  )
                : tr(
                    language,
                    'Aucun trajet ne peut transporter ce colis actuellement. Un trajet doit suivre la même route, être à venir et disposer d’assez de capacité.',
                    'No trip can carry this parcel right now. A trip must follow the same route, be upcoming and have enough capacity.',
                  )}
            </p>

            <div className="empty-state-actions">
              <Link
                href={mode === 'trip' ? '/trips' : '/parcels'}
                className="btn secondary"
              >
                {mode === 'trip'
                  ? tr(language, 'Retour aux trajets', 'Back to trips')
                  : tr(language, 'Retour aux colis', 'Back to parcels')}
              </Link>
            </div>
          </div>
        ) : null}

        {!loading && suggestions.length > 0 ? (
          <div className="matching-list">
            {suggestions.map((suggestion) => {
              const target = mode === 'trip' ? suggestion.parcel : suggestion.trip;

              if (!target) return null;

              const score = getScore(suggestion);
              const reasons = getMatchReasons(suggestion, language);
              const busy =
                bookingLoadingId ===
                (suggestion.trip?.id ?? suggestion.parcel?.id ?? '');

              return (
                <article className="matching-card" key={target.id}>
                  <div className="matching-card-head">
                    <div>
                      <span className="account-card-label">
                        {mode === 'trip'
                          ? tr(language, 'Colis compatible', 'Compatible parcel')
                          : tr(language, 'Trajet compatible', 'Compatible trip')}
                      </span>

                      <h2>
                        {mode === 'trip'
                          ? suggestion.parcel?.title ??
                            tr(language, 'Colis', 'Parcel')
                          : formatRoute(suggestion.trip)}
                      </h2>

                      {mode === 'trip' ? (
                        <p>{formatRoute(suggestion.parcel)}</p>
                      ) : (
                        <p>
                          {tr(language, 'Départ', 'Departure')} :{' '}
                          {formatDate(suggestion.trip?.departureDate, language)}
                        </p>
                      )}
                    </div>

                    {score !== null ? (
                      <div className={getScoreClass(score)}>
                        <strong>{score}</strong>
                        <span>{tr(language, 'compatibilité', 'match')}</span>
                      </div>
                    ) : null}
                  </div>

                  <div className="matching-card-grid">
                    {mode === 'trip' ? (
                      <>
                        <div>
                          <span>{tr(language, 'Poids', 'Weight')}</span>
                          <strong>
                            {formatWeight(suggestion.parcel?.weightKg)}
                          </strong>
                        </div>

                        <div>
                          <span>{tr(language, 'Catégorie', 'Category')}</span>
                          <strong>{suggestion.parcel?.category ?? '—'}</strong>
                        </div>
                      </>
                    ) : (
                      <>
                        <div>
                          <span>{tr(language, 'Arrivée', 'Arrival')}</span>
                          <strong>
                            {formatDate(suggestion.trip?.arrivalDate, language)}
                          </strong>
                        </div>

                        <div>
                          <span>{tr(language, 'Route', 'Route')}</span>
                          <strong>{formatRoute(suggestion.trip)}</strong>
                        </div>
                      </>
                    )}

                    <div>
                      <span>
                        {tr(language, 'Capacité restante', 'Remaining capacity')}
                      </span>
                      <strong>
                        {formatWeight(
                          suggestion.availableWeightKg ??
                            suggestion.trip?.availableWeightKg,
                        )}
                      </strong>
                    </div>

                    <div>
                      <span>{tr(language, 'Prix estimé', 'Estimated price')}</span>
                      <strong>
                        {formatMoney(suggestion.estimatedPriceUsd, language)}
                      </strong>
                    </div>
                  </div>

                  {reasons.length > 0 ? (
                    <ul className="matching-reasons">
                      {reasons.map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                  ) : null}

                  <p className="matching-estimate-note">
                    {tr(
                      language,
                      'Prix indicatif. Le montant définitif est calculé par ColiGo à la réservation.',
                      'Indicative price. The final amount is computed by ColiGo at booking time.',
                    )}
                  </p>

                  <div className="matching-card-actions">
                    <button
                      type="button"
                      className="btn primary"
                      disabled={busy}
                      onClick={() => createBooking(suggestion)}
                    >
                      {busy
                        ? tr(language, 'Création...', 'Creating...')
                        : mode === 'trip'
                          ? tr(language, 'Proposer le transport', 'Offer to carry')
                          : tr(language, 'Choisir ce trajet', 'Choose this trip')}
                    </button>

                    <Link href="/bookings" className="btn secondary">
                      {tr(language, 'Voir mes réservations', 'View my bookings')}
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

export default function MatchingPage() {
  return (
    <Suspense
      fallback={
        <main className="account-page matching-page">
          <div className="account-loading">Chargement...</div>
        </main>
      }
    >
      <MatchingPageContent />
    </Suspense>
  );
}
