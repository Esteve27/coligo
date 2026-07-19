'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  apiJson,
  getUserProfile,
  getUserToken,
  type AuthUser,
} from '../../../../lib/api';
import { translations } from '../../../../lib/i18n';
import { useLanguage } from '../../../../lib/useLanguage';
import AppNavbar from '../../../components/AppNavbar';

type CountryCode =
  | 'Canada'
  | 'France'
  | 'Belgique'
  | 'Bénin'
  | 'Sénégal'
  | 'Cameroun'
  | 'Cote Ivoire'
  | 'Mali'
  | 'Togo'
  | 'Burkina Faso'
  | 'Niger'
  | 'Guinée'
  | 'Royaume-Uni'
  | 'Allemagne'
  | 'Italie';

type CountryOption = {
  name: CountryCode;
  apiValue: string;
  currency: string;
  currencyLabel: string;
  fallbackUsdRate: number;
  phonePrefix: string;
  cities: string[];
};

type TripItem = {
  id: string;
  travelerId?: string;
  status?: string;
  departureCountry?: string;
  departureCity?: string;
  arrivalCountry?: string;
  arrivalCity?: string;
  departureDate?: string;
  arrivalDate?: string;
  availableWeightKg?: number;
  pricePerKgLocal?: number;
  pricePerKgCurrency?: string;
  pricePerKgUsd?: number;
  acceptedCategories?: string[];
  notes?: string;
};

type TripFormState = {
  departureCountry: CountryCode;
  departureCity: string;
  arrivalCountry: CountryCode;
  arrivalCity: string;
  departureDate: string;
  arrivalDate: string;
  availableWeightKg: string;
  pricePerKgLocal: string;
  pricePerKgCurrency: string;
  pricePerKgUsd: string;
  acceptedCategories: string;
  notes: string;
};

const COUNTRIES: CountryOption[] = [
  {
    name: 'Canada',
    apiValue: 'Canada',
    currency: 'CAD',
    currencyLabel: 'dollar canadien',
    fallbackUsdRate: 1.36,
    phonePrefix: '+1',
    cities: ['Montréal - YUL', 'Québec - YQB', 'Toronto - YYZ', 'Ottawa - YOW'],
  },
  {
    name: 'France',
    apiValue: 'France',
    currency: 'EUR',
    currencyLabel: 'euro',
    fallbackUsdRate: 0.92,
    phonePrefix: '+33',
    cities: ['Paris - CDG', 'Paris - ORY', 'Lyon - LYS', 'Marseille - MRS'],
  },
  {
    name: 'Belgique',
    apiValue: 'Belgium',
    currency: 'EUR',
    currencyLabel: 'euro',
    fallbackUsdRate: 0.92,
    phonePrefix: '+32',
    cities: ['Bruxelles - BRU', 'Charleroi - CRL', 'Liège - LGG', 'Anvers - ANR'],
  },
  {
    name: 'Bénin',
    apiValue: 'Benin',
    currency: 'XOF',
    currencyLabel: 'franc CFA BCEAO',
    fallbackUsdRate: 565,
    phonePrefix: '+229',
    cities: ['Cotonou - COO'],
  },
  {
    name: 'Sénégal',
    apiValue: 'Senegal',
    currency: 'XOF',
    currencyLabel: 'franc CFA BCEAO',
    fallbackUsdRate: 565,
    phonePrefix: '+221',
    cities: ['Dakar - DSS', 'Cap Skirring - CSK'],
  },
  {
    name: 'Cameroun',
    apiValue: 'Cameroon',
    currency: 'XAF',
    currencyLabel: 'franc CFA BEAC',
    fallbackUsdRate: 565,
    phonePrefix: '+237',
    cities: ['Douala - DLA', 'Yaoundé - NSI', 'Garoua - GOU'],
  },
  {
    name: 'Cote Ivoire',
    apiValue: "Cote d'Ivoire",
    currency: 'XOF',
    currencyLabel: 'franc CFA BCEAO',
    fallbackUsdRate: 565,
    phonePrefix: '+225',
    cities: ['Abidjan - ABJ', 'Bouaké - BYK', 'San-Pédro - SPY'],
  },
  {
    name: 'Mali',
    apiValue: 'Mali',
    currency: 'XOF',
    currencyLabel: 'franc CFA BCEAO',
    fallbackUsdRate: 565,
    phonePrefix: '+223',
    cities: ['Bamako - BKO', 'Gao - GAQ', 'Kayes - KYS'],
  },
  {
    name: 'Togo',
    apiValue: 'Togo',
    currency: 'XOF',
    currencyLabel: 'franc CFA BCEAO',
    fallbackUsdRate: 565,
    phonePrefix: '+228',
    cities: ['Lomé - LFW', 'Niamtougou - LRL'],
  },
  {
    name: 'Burkina Faso',
    apiValue: 'Burkina Faso',
    currency: 'XOF',
    currencyLabel: 'franc CFA BCEAO',
    fallbackUsdRate: 565,
    phonePrefix: '+226',
    cities: ['Ouagadougou - OUA', 'Bobo-Dioulasso - BOY'],
  },
  {
    name: 'Niger',
    apiValue: 'Niger',
    currency: 'XOF',
    currencyLabel: 'franc CFA BCEAO',
    fallbackUsdRate: 565,
    phonePrefix: '+227',
    cities: ['Niamey - NIM', 'Agadez - AJY'],
  },
  {
    name: 'Guinée',
    apiValue: 'Guinea',
    currency: 'GNF',
    currencyLabel: 'franc guinéen',
    fallbackUsdRate: 8600,
    phonePrefix: '+224',
    cities: ['Conakry - CKY', 'Kankan - KNN', 'Labé - LEK'],
  },
  {
    name: 'Royaume-Uni',
    apiValue: 'United Kingdom',
    currency: 'GBP',
    currencyLabel: 'livre sterling',
    fallbackUsdRate: 0.79,
    phonePrefix: '+44',
    cities: ['Londres - LHR', 'Londres - LGW', 'Manchester - MAN', 'Birmingham - BHX'],
  },
  {
    name: 'Allemagne',
    apiValue: 'Germany',
    currency: 'EUR',
    currencyLabel: 'euro',
    fallbackUsdRate: 0.92,
    phonePrefix: '+49',
    cities: ['Berlin - BER', 'Francfort - FRA', 'Munich - MUC', 'Düsseldorf - DUS'],
  },
  {
    name: 'Italie',
    apiValue: 'Italy',
    currency: 'EUR',
    currencyLabel: 'euro',
    fallbackUsdRate: 0.92,
    phonePrefix: '+39',
    cities: ['Rome - FCO', 'Milan - MXP', 'Venise - VCE', 'Naples - NAP'],
  },
];

function getCountryFromValue(value?: string): CountryOption {
  return (
    COUNTRIES.find((country) => country.name === value) ??
    COUNTRIES.find((country) => country.apiValue === value) ??
    COUNTRIES[0]
  );
}

function toDateInputValue(value?: string) {
  if (!value) return '';

  return value.slice(0, 10);
}

function toNumberString(value?: number) {
  if (value === undefined || value === null) return '';

  return String(value);
}

function getInitialForm(): TripFormState {
  return {
    departureCountry: 'Canada',
    departureCity: COUNTRIES[0].cities[0],
    arrivalCountry: 'Bénin',
    arrivalCity: 'Cotonou - COO',
    departureDate: '',
    arrivalDate: '',
    availableWeightKg: '',
    pricePerKgLocal: '',
    pricePerKgCurrency: 'CAD',
    pricePerKgUsd: '',
    acceptedCategories: '',
    notes: '',
  };
}

export default function EditTripPage() {
  const params = useParams();
  const tripId = String(params?.id ?? '');

  const { language } = useLanguage();
  const t = translations[language].trips.edit;

  const [user, setUser] = useState<AuthUser | null>(null);
  const [trip, setTrip] = useState<TripItem | null>(null);
  const [form, setForm] = useState<TripFormState>(getInitialForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const departureCountry = useMemo(
    () => getCountryFromValue(form.departureCountry),
    [form.departureCountry],
  );

  const arrivalCountry = useMemo(
    () => getCountryFromValue(form.arrivalCountry),
    [form.arrivalCountry],
  );

  useEffect(() => {
    async function loadTrip() {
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
        const data = await apiJson<TripItem>(`/trips/${tripId}`, {
          method: 'GET',
          token,
        });

        const departure = getCountryFromValue(data.departureCountry);
        const arrival = getCountryFromValue(data.arrivalCountry);

        setTrip(data);
        setForm({
          departureCountry: departure.name,
          departureCity: data.departureCity || departure.cities[0],
          arrivalCountry: arrival.name,
          arrivalCity: data.arrivalCity || arrival.cities[0],
          departureDate: toDateInputValue(data.departureDate),
          arrivalDate: toDateInputValue(data.arrivalDate),
          availableWeightKg: toNumberString(data.availableWeightKg),
          pricePerKgLocal: toNumberString(data.pricePerKgLocal),
          pricePerKgCurrency: data.pricePerKgCurrency || departure.currency,
          pricePerKgUsd: toNumberString(data.pricePerKgUsd),
          acceptedCategories: (data.acceptedCategories ?? []).join(', '),
          notes: data.notes ?? '',
        });
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : translations[language].trips.edit.errorLoad,
        );
      } finally {
        setLoading(false);
      }
    }

    if (tripId) {
      loadTrip();
    }
  }, [tripId]);

  function updateField<K extends keyof TripFormState>(
    key: K,
    value: TripFormState[K],
  ) {
    setForm((current) => ({
      ...current,
      [key]: value,
    }));
  }

  function handleDepartureCountryChange(value: CountryCode) {
    const country = getCountryFromValue(value);

    setForm((current) => ({
      ...current,
      departureCountry: country.name,
      departureCity: country.cities[0],
      pricePerKgCurrency: country.currency,
    }));
  }

  function handleArrivalCountryChange(value: CountryCode) {
    const country = getCountryFromValue(value);

    setForm((current) => ({
      ...current,
      arrivalCountry: country.name,
      arrivalCity: country.cities[0],
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const token = getUserToken();

    if (!token) {
      window.location.href = '/login';
      return;
    }

    const availableWeightKg = Number(form.availableWeightKg);
    const pricePerKgLocal = Number(form.pricePerKgLocal || 0);
    const pricePerKgUsd = Number(form.pricePerKgUsd || 0);

    if (!Number.isFinite(availableWeightKg) || availableWeightKg <= 0) {
      setError(t.errorWeight);
      return;
    }

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const payload = {
        departureCountry: departureCountry.apiValue,
        departureCity: form.departureCity,
        arrivalCountry: arrivalCountry.apiValue,
        arrivalCity: form.arrivalCity,
        departureDate: form.departureDate,
        arrivalDate: form.arrivalDate,
        availableWeightKg,
        pricePerKgLocal,
        pricePerKgCurrency: form.pricePerKgCurrency,
        pricePerKgUsd,
        acceptedCategories: form.acceptedCategories
          .split(',')
          .map((category) => category.trim())
          .filter(Boolean),
        notes: form.notes,
      };

      await apiJson(`/trips/${tripId}`, {
        method: 'PATCH',
        token,
        body: payload,
      });

      setSuccess(t.successSave);

      setTimeout(() => {
        window.location.href = '/trips';
      }, 700);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t.errorSave,
      );
    } finally {
      setSaving(false);
    }
  }

  // Compte unique (PHASE 64-G) : la propriété se juge par l'id du propriétaire
  // (travelerId), pas par un « type de compte ». Tout compte ayant publié le
  // trajet peut le modifier.
  const isOwner = Boolean(trip?.travelerId) && trip?.travelerId === user?.id;

  return (
    <main className="parcel-page trip-create-page trip-edit-page">
      <AppNavbar subtitle={t.navSubtitle} />

      <section className="parcel-hero">
        <div>
          <span className="eyebrow">{t.eyebrow}</span>
          <h1>{t.title}</h1>
          <p>{t.description}</p>
        </div>

        <div className="parcel-hero-card">
          <span>{t.heroCardLabel}</span>
          <strong>{tripId ? tripId : '—'}</strong>
          <p>{t.heroCardSubtitle}</p>
        </div>
      </section>

      <section className="parcel-form-section">
        {loading ? (
          <div className="account-loading">{t.loading}</div>
        ) : null}

        {!loading && !isOwner ? (
          <div className="empty-state-card">
            <h2>{t.accessDeniedTitle}</h2>
            <p>{t.accessDeniedMessage}</p>
            <Link href="/trips" className="btn secondary">
              {t.backToTrips}
            </Link>
          </div>
        ) : null}

        {!loading && isOwner ? (
          <form className="parcel-form-card" onSubmit={handleSubmit}>
            {error ? <p className="form-error">{error}</p> : null}
            {success ? <p className="form-success">{success}</p> : null}

            <div className="form-grid two-columns">
              <label>
                {t.departureCountryLabel}
                <select
                  value={form.departureCountry}
                  onChange={(event) =>
                    handleDepartureCountryChange(event.target.value as CountryCode)
                  }
                >
                  {COUNTRIES.map((country) => (
                    <option key={country.name} value={country.name}>
                      {country.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                {t.departureCityLabel}
                <select
                  value={form.departureCity}
                  onChange={(event) =>
                    updateField('departureCity', event.target.value)
                  }
                >
                  {departureCountry.cities.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                {t.arrivalCountryLabel}
                <select
                  value={form.arrivalCountry}
                  onChange={(event) =>
                    handleArrivalCountryChange(event.target.value as CountryCode)
                  }
                >
                  {COUNTRIES.map((country) => (
                    <option key={country.name} value={country.name}>
                      {country.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                {t.arrivalCityLabel}
                <select
                  value={form.arrivalCity}
                  onChange={(event) =>
                    updateField('arrivalCity', event.target.value)
                  }
                >
                  {arrivalCountry.cities.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                {t.departureDateLabel}
                <input
                  type="date"
                  value={form.departureDate}
                  onChange={(event) =>
                    updateField('departureDate', event.target.value)
                  }
                />
              </label>

              <label>
                {t.arrivalDateLabel}
                <input
                  type="date"
                  value={form.arrivalDate}
                  onChange={(event) =>
                    updateField('arrivalDate', event.target.value)
                  }
                />
              </label>

              <label>
                {t.weightLabel}
                <input
                  type="number"
                  min="0.1"
                  step="0.1"
                  value={form.availableWeightKg}
                  onChange={(event) =>
                    updateField('availableWeightKg', event.target.value)
                  }
                />
              </label>

              <label>
                {t.priceLocalLabel}
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.pricePerKgLocal}
                  onChange={(event) =>
                    updateField('pricePerKgLocal', event.target.value)
                  }
                />
              </label>

              <label>
                {t.currencyLabel}
                <input
                  value={form.pricePerKgCurrency}
                  onChange={(event) =>
                    updateField('pricePerKgCurrency', event.target.value)
                  }
                />
              </label>

              <label>
                {t.priceUsdLabel}
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.pricePerKgUsd}
                  onChange={(event) =>
                    updateField('pricePerKgUsd', event.target.value)
                  }
                />
              </label>
            </div>

            <label>
              {t.categoriesLabel}
              <input
                value={form.acceptedCategories}
                onChange={(event) =>
                  updateField('acceptedCategories', event.target.value)
                }
                placeholder="Documents, Electronics, Clothing"
              />
            </label>

            <label>
              {t.notesLabel}
              <textarea
                value={form.notes}
                onChange={(event) => updateField('notes', event.target.value)}
                rows={4}
                placeholder={t.notesPlaceholder}
              />
            </label>

            <div className="parcel-form-actions">
              <Link href="/trips" className="btn secondary">
                {t.cancel}
              </Link>

              <button type="submit" className="btn primary" disabled={saving}>
                {saving ? t.saving : t.save}
              </button>
            </div>
          </form>
        ) : null}
      </section>
    </main>
  );
}
