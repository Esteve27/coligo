'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import {
  apiJson,
  getUserProfile,
  getUserToken,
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
  declaredValueLocal?: number;
  declaredValueCurrency?: string;
  departureCountry?: string;
  departureCity?: string;
  arrivalCountry?: string;
  arrivalCity?: string;
  recipientName?: string;
  recipientPhone?: string;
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
  pricePerKgUsd?: number;
  pricePerKgLocal?: number;
  pricePerKgCurrency?: string;
  paymentCurrency?: string;
  notes?: string;
  status?: string;
  traveler?: {
    id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    trustScore?: number;
    trustLevel?: string;
    isKycVerified?: boolean;
  };
};

type CreatedBooking = {
  id: string;
  parcelId?: string;
  tripId?: string;
  status?: string;
};

const DEFAULT_PRICE_PER_KG_USD = 20;
const PLATFORM_FIXED_FEE_USD = 10;
const PLATFORM_COMMISSION_RATE = 0.25;
const PRICING_CURRENCY = 'USD';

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

function normalizeText(value?: string) {
  return (value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim();
}

function getPersonName(
  person?: {
    firstName?: string;
    lastName?: string;
    email?: string;
  },
  language: Language = 'fr',
) {
  const fullName = `${person?.firstName ?? ''} ${person?.lastName ?? ''}`.trim();

  return fullName || person?.email || (language === 'en' ? 'Traveler' : 'Voyageur');
}

function formatMoney(
  value?: number,
  currency = PRICING_CURRENCY,
  language: Language = 'fr',
) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '—';
  }

  const locale = language === 'en' ? 'en-US' : 'fr-FR';

  return `${value.toLocaleString(locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} ${currency}`;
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

function computePricing(parcel: ParcelItem, trip: TripItem) {
  const weightKg = Number(parcel.weightKg ?? 0);
  const pricePerKgUsd = getTripPricePerKgUsd(trip);

  const transportPriceUsd = weightKg * pricePerKgUsd;
  const platformFixedFeeUsd = PLATFORM_FIXED_FEE_USD;
  const platformCommissionUsd = transportPriceUsd * PLATFORM_COMMISSION_RATE;
  const platformFeeUsd = platformCommissionUsd + platformFixedFeeUsd;
  const senderTotalUsd = transportPriceUsd + platformFixedFeeUsd;
  const travelerPayoutUsd = transportPriceUsd - platformCommissionUsd;

  return {
    currency: PRICING_CURRENCY,
    weightKg,
    pricePerKgUsd: Number(pricePerKgUsd.toFixed(2)),
    transportPriceUsd: Number(transportPriceUsd.toFixed(2)),
    platformFixedFeeUsd: Number(platformFixedFeeUsd.toFixed(2)),
    platformCommissionUsd: Number(platformCommissionUsd.toFixed(2)),
    platformCommissionRate: PLATFORM_COMMISSION_RATE,
    platformFeeUsd: Number(platformFeeUsd.toFixed(2)),
    senderTotalUsd: Number(senderTotalUsd.toFixed(2)),
    travelerPayoutUsd: Number(travelerPayoutUsd.toFixed(2)),
  };
}

function isParcelBookable(parcel: ParcelItem | null) {
  const status = normalizeText(parcel?.status);

  return !status || status === 'published' || status === 'matched';
}

function isTripCompatible(parcel: ParcelItem, trip: TripItem) {
  const parcelDepartureCountry = normalizeText(parcel.departureCountry);
  const parcelArrivalCountry = normalizeText(parcel.arrivalCountry);
  const tripDepartureCountry = normalizeText(trip.departureCountry);
  const tripArrivalCountry = normalizeText(trip.arrivalCountry);

  const sameCountries =
    parcelDepartureCountry &&
    parcelArrivalCountry &&
    tripDepartureCountry &&
    tripArrivalCountry &&
    parcelDepartureCountry === tripDepartureCountry &&
    parcelArrivalCountry === tripArrivalCountry;

  const parcelWeight = Number(parcel.weightKg ?? 0);
  const tripCapacity = Number(trip.availableWeightKg ?? 0);

  const tripStatus = normalizeText(trip.status);
  const tripIsAvailable = !tripStatus || tripStatus === 'published';

  return Boolean(
    sameCountries &&
      tripIsAvailable &&
      tripCapacity >= parcelWeight,
  );
}

function MatchingPageContent() {
  const searchParams = useSearchParams();
  const parcelId = searchParams.get('parcelId');

  const { language } = useLanguage();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [parcel, setParcel] = useState<ParcelItem | null>(null);
  const [trips, setTrips] = useState<TripItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [bookingLoadingId, setBookingLoadingId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const parcelCanBeBooked = isParcelBookable(parcel);

  const compatibleTrips = useMemo(() => {
    if (!parcel) return [];

    return trips.filter((trip) => isTripCompatible(parcel, trip));
  }, [parcel, trips]);

  useEffect(() => {
    async function loadMatchingData() {
      const currentToken = getUserToken();
      const profile = getUserProfile();

      if (!currentToken) {
        window.location.href = '/login';
        return;
      }

      if (!parcelId) {
        setError('no_parcel');
        setLoading(false);
        return;
      }

      setUser(profile);
      setLoading(true);
      setError('');
      setSuccess('');

      try {
        const [parcelsData, tripsData] = await Promise.all([
          apiJson<unknown>('/parcels', {
            method: 'GET',
            token: currentToken,
          }),
          apiJson<unknown>('/trips', {
            method: 'GET',
            token: currentToken,
          }),
        ]);

        const parcels = normalizeList<ParcelItem>(parcelsData);
        const loadedTrips = normalizeList<TripItem>(tripsData);

        const selectedParcel = parcels.find((item) => item.id === parcelId);

        if (!selectedParcel) {
          setError(
            language === 'en'
              ? 'Selected parcel was not found.'
              : 'Le colis selectionne est introuvable.',
          );
          setParcel(null);
        } else {
          setParcel(selectedParcel);
        }

        setTrips(loadedTrips);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : language === 'en'
              ? 'Unable to load matching data.'
              : 'Impossible de charger les donnees de matching.',
        );
      } finally {
        setLoading(false);
      }
    }

    loadMatchingData();
  }, [parcelId]);

  async function createBooking(trip: TripItem) {
    const currentToken = getUserToken();

    if (!parcel || !user?.id) {
      setError(
        language === 'en'
          ? 'Unable to create booking. Missing parcel or user.'
          : 'Impossible de creer la reservation. Colis ou utilisateur manquant.',
      );
      return;
    }

    if (!isParcelBookable(parcel)) {
      setError(
        language === 'en'
          ? 'This parcel already has a booking.'
          : 'Ce colis a deja une reservation. Vous ne pouvez pas le reserver une deuxieme fois.',
      );
      return;
    }

    const pricing = computePricing(parcel, trip);

    setBookingLoadingId(trip.id);
    setError('');
    setSuccess('');

    const payload = {
      parcelId: parcel.id,
      tripId: trip.id,
      senderId: parcel.senderId ?? user.id,
      travelerId: trip.travelerId ?? trip.traveler?.id,

      status: 'pending',
      paymentStatus: 'pending',

      currency: PRICING_CURRENCY,

      priceLocal: pricing.senderTotalUsd,
      transportPriceLocal: pricing.transportPriceUsd,
      platformFeeLocal: pricing.platformFeeUsd,
      platformFixedFeeLocal: pricing.platformFixedFeeUsd,
      platformCommissionLocal: pricing.platformCommissionUsd,
      platformCommissionRate: pricing.platformCommissionRate,
      travelerPayoutLocal: pricing.travelerPayoutUsd,

      priceUsd: pricing.senderTotalUsd,
      transportPriceUsd: pricing.transportPriceUsd,
      platformFeeUsd: pricing.platformFeeUsd,
      platformFixedFeeUsd: pricing.platformFixedFeeUsd,
      platformCommissionUsd: pricing.platformCommissionUsd,
      travelerPayoutUsd: pricing.travelerPayoutUsd,
    };

    try {
      const created = await apiJson<CreatedBooking>('/bookings', {
        method: 'POST',
        token: currentToken,
        body: payload,
      });

      setSuccess(
        language === 'en'
          ? `Booking created successfully. Reference: ${created.id}`
          : `Reservation creee avec succes. Reference : ${created.id}`,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : language === 'en'
            ? 'Unable to create booking.'
            : 'Impossible de creer la reservation.',
      );
    } finally {
      setBookingLoadingId('');
    }
  }

  return (
    <main className="account-page">
      <AppNavbar subtitle={language === 'fr' ? 'Trajets compatibles' : 'Matching trips'} />

      <section className="account-hero">
        <div>
          <span className="eyebrow">{language === 'en' ? 'MATCHING' : 'TRAJETS COMPATIBLES'}</span>

          <h1>
            {language === 'en'
              ? 'Find a compatible trip.'
              : 'Trouver un trajet compatible.'}
          </h1>

          <p>
            {language === 'en'
              ? 'Select a traveler trip that matches your parcel route and available weight.'
              : 'Selectionnez un trajet dont le pays de depart, le pays d\'arrivee et le poids disponible correspondent a votre colis.'}
          </p>
        </div>

        <div className="account-profile-card">
          <span>
            {language === 'en' ? 'Compatible trips' : 'Trajets compatibles'}
          </span>
          <strong>{compatibleTrips.length}</strong>
          <p>
            {parcel
              ? `${parcel.departureCity ?? parcel.departureCountry ?? '—'} → ${
                  parcel.arrivalCity ?? parcel.arrivalCountry ?? '—'
                }`
              : language === 'en'
                ? 'No parcel selected'
                : 'Aucun colis sélectionné'}
          </p>
        </div>
      </section>

      <section className="matching-section">
        {loading ? (
          <div className="account-loading">
            {language === 'en'
              ? 'Loading compatible trips...'
              : 'Chargement des trajets compatibles...'}
          </div>
        ) : null}

        {error ? (
          <p className="form-error">
            {error === 'no_parcel'
              ? (language === 'en' ? 'No parcel selected.' : 'Aucun colis sélectionné.')
              : error}
          </p>
        ) : null}
        {success ? <p className="form-success">{success}</p> : null}

        {!loading && parcel && !parcelCanBeBooked ? (
          <p className="form-error">
            {language === 'en'
              ? 'This parcel already has a booking. You can view it in My bookings.'
              : 'Ce colis a deja une reservation. Vous pouvez la consulter dans Mes reservations.'}
          </p>
        ) : null}

        {!loading && parcel ? (
          <article className="matching-parcel-card">
            <span className="account-card-label">
              {language === 'en' ? 'Selected parcel' : 'Colis selectionne'}
            </span>

            <h2>{parcel.title ?? 'Parcel'}</h2>

            <p>
              {parcel.departureCity ?? parcel.departureCountry ?? '—'} →{' '}
              {parcel.arrivalCity ?? parcel.arrivalCountry ?? '—'}
            </p>

            <div className="matching-parcel-details">
              <div>
                <span>{language === 'en' ? 'Weight' : 'Poids'}</span>
                <strong>
                  {typeof parcel.weightKg === 'number'
                    ? `${parcel.weightKg} kg`
                    : '—'}
                </strong>
              </div>

              <div>
                <span>{language === 'en' ? 'Category' : 'Categorie'}</span>
                <strong>{parcel.category ?? '—'}</strong>
              </div>

              <div>
                <span>
                  {language === 'en' ? 'Declared value' : 'Valeur declaree'}
                </span>
                <strong>
                  {formatMoney(
                    parcel.declaredValueLocal,
                    parcel.declaredValueCurrency,
                    language,
                  )}
                </strong>
              </div>
            </div>
          </article>
        ) : null}

        {!loading && !error && parcel && compatibleTrips.length === 0 ? (
          <div className="empty-state-card">
            <h2>
              {language === 'en'
                ? 'No compatible trip yet.'
                : 'Aucun trajet compatible pour le moment.'}
            </h2>

            <p>
              {language === 'en'
                ? 'A trip must match the same departure country, arrival country and available weight.'
                : 'Un trajet doit correspondre au meme pays de depart, au meme pays d\'arrivee et au poids disponible.'}
            </p>

            <div className="empty-state-actions">
              <Link href="/trips/new" className="btn primary">
                {language === 'en' ? 'Publish a trip' : 'Publier un trajet'}
              </Link>

              <Link href="/parcels" className="btn secondary">
                {language === 'en' ? 'Back to parcels' : 'Retour aux colis'}
              </Link>
            </div>
          </div>
        ) : null}

        {!loading && compatibleTrips.length > 0 ? (
          <div className="matching-list">
            {compatibleTrips.map((trip) => {
              const pricing = parcel ? computePricing(parcel, trip) : null;

              return (
                <article className="matching-trip-card" key={trip.id}>
                  <div className="matching-trip-main">
                    <span className="account-card-label">
                      {language === 'en'
                        ? 'Compatible trip'
                        : 'Trajet compatible'}
                    </span>

                    <h2>
                      {trip.departureCity ?? trip.departureCountry ?? '—'} →{' '}
                      {trip.arrivalCity ?? trip.arrivalCountry ?? '—'}
                    </h2>

                    <p>
                      {language === 'en' ? 'Traveler' : 'Voyageur'} :{' '}
                      {getPersonName(trip.traveler, language)}
                    </p>
                  </div>

                  {pricing ? (
                    <div className="matching-trip-summary">
                      <div>
                        <span>{language === 'en' ? 'Departure' : 'Depart'}</span>
                        <strong>{formatDate(trip.departureDate, language)}</strong>
                      </div>

                      <div>
                        <span>{language === 'en' ? 'Arrival' : 'Arrivee'}</span>
                        <strong>{formatDate(trip.arrivalDate, language)}</strong>
                      </div>

                      <div>
                        <span>{language === 'en' ? 'Capacity' : 'Capacite'}</span>
                        <strong>
                          {typeof trip.availableWeightKg === 'number'
                            ? `${trip.availableWeightKg} kg`
                            : '—'}
                        </strong>
                      </div>

                      <div>
                        <span>{language === 'en' ? 'Delivery fee' : 'Frais de livraison'}</span>
                        <strong>
                          {formatMoney(
                            pricing.senderTotalUsd,
                            pricing.currency,
                            language,
                          )}
                        </strong>
                      </div>
                    </div>
                  ) : null}

                  {trip.notes ? (
                    <div className="matching-trip-note">
                      <span>
                        {language === 'en'
                          ? 'Traveler notes'
                          : 'Notes du voyageur'}
                      </span>
                      <p>{trip.notes}</p>
                    </div>
                  ) : null}

                  <div className="matching-trip-actions">
                    {parcelCanBeBooked ? (
                      <button
                        type="button"
                        className="btn primary"
                        disabled={bookingLoadingId === trip.id}
                        onClick={() => createBooking(trip)}
                      >
                        {bookingLoadingId === trip.id
                          ? language === 'en'
                            ? 'Creating...'
                            : 'Creation...'
                          : language === 'en'
                            ? 'Choose this trip'
                            : 'Choisir ce trajet'}
                      </button>
                    ) : null}

                    <Link href="/parcels" className="btn secondary">
                      {language === 'en' ? 'Back to parcels' : 'Retour aux colis'}
                    </Link>

                    <Link href="/bookings" className="btn secondary">
                      {language === 'en'
                        ? 'View bookings'
                        : 'Voir les reservations'}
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
        <main className="account-page">
          <div className="account-loading">Chargement...</div>
        </main>
      }
    >
      <MatchingPageContent />
    </Suspense>
  );
}
