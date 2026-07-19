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
import {
  PARCEL_CATEGORY_VALUES,
  getParcelCategoryLabel,
} from '../../../../lib/business-labels';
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

type ParcelItem = {
  id: string;
  senderId?: string;
  title?: string;
  category?: string;
  description?: string;
  weightKg?: number;
  declaredValueLocal?: number;
  declaredValueCurrency?: string;
  declaredValueUsd?: number;
  paymentCurrency?: string;
  exchangeRateFromUsd?: number;
  departureCountry?: string;
  departureCity?: string;
  arrivalCountry?: string;
  arrivalCity?: string;
  recipientName?: string;
  recipientPhone?: string;
  insuranceLevel?: string;
  photoUrls?: string[];
  safeScanVideoUrl?: string;
  specialInstructions?: string;
  status?: string;
};

type ParcelFormState = {
  title: string;
  category: string;
  description: string;
  weightKg: string;
  declaredValueLocal: string;
  declaredValueCurrency: string;
  declaredValueUsd: string;
  paymentCurrency: string;
  exchangeRateFromUsd: string;
  departureCountry: CountryCode;
  departureCity: string;
  arrivalCountry: CountryCode;
  arrivalCity: string;
  recipientName: string;
  recipientPhone: string;
  insuranceLevel: string;
  photoUrls: string;
  safeScanVideoUrl: string;
  specialInstructions: string;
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

// Valeurs canoniques centralisées (voir lib/business-labels).
const CATEGORY_OPTIONS = [...PARCEL_CATEGORY_VALUES];

function getCountryFromValue(value?: string): CountryOption {
  return (
    COUNTRIES.find((country) => country.name === value) ??
    COUNTRIES.find((country) => country.apiValue === value) ??
    COUNTRIES[0]
  );
}

function toNumberString(value?: number) {
  if (value === undefined || value === null) return '';

  return String(value);
}

function getInitialForm(): ParcelFormState {
  return {
    title: '',
    category: 'Documents',
    description: '',
    weightKg: '',
    declaredValueLocal: '',
    declaredValueCurrency: 'CAD',
    declaredValueUsd: '',
    paymentCurrency: 'CAD',
    exchangeRateFromUsd: '1.36',
    departureCountry: 'Canada',
    departureCity: COUNTRIES[0].cities[0],
    arrivalCountry: 'Bénin',
    arrivalCity: 'Cotonou - COO',
    recipientName: '',
    recipientPhone: '',
    insuranceLevel: 'none',
    photoUrls: '',
    safeScanVideoUrl: '',
    specialInstructions: '',
  };
}

export default function EditParcelPage() {
  const params = useParams();
  const parcelId = String(params?.id ?? '');

  const { language } = useLanguage();
  const t = translations[language].parcels.edit;

  const [user, setUser] = useState<AuthUser | null>(null);
  const [parcel, setParcel] = useState<ParcelItem | null>(null);
  const [form, setForm] = useState<ParcelFormState>(getInitialForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [complianceConfirmed, setComplianceConfirmed] = useState(false);

  const departureCountry = useMemo(
    () => getCountryFromValue(form.departureCountry),
    [form.departureCountry],
  );

  const arrivalCountry = useMemo(
    () => getCountryFromValue(form.arrivalCountry),
    [form.arrivalCountry],
  );

  const insuranceOptions = [
    { value: 'none', label: t.insuranceNone },
    { value: 'basic', label: t.insuranceBasic },
    { value: 'standard', label: t.insuranceStandard },
    { value: 'premium', label: t.insurancePremium },
  ];

  useEffect(() => {
    async function loadParcel() {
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
        const data = await apiJson<ParcelItem>(`/parcels/${parcelId}`, {
          method: 'GET',
          token,
        });

        const departure = getCountryFromValue(data.departureCountry);
        const arrival = getCountryFromValue(data.arrivalCountry);

        setParcel(data);
        setForm({
          title: data.title ?? '',
          category: data.category ?? 'Documents',
          description: data.description ?? '',
          weightKg: toNumberString(data.weightKg),
          declaredValueLocal: toNumberString(data.declaredValueLocal),
          declaredValueCurrency: data.declaredValueCurrency || departure.currency,
          declaredValueUsd: toNumberString(data.declaredValueUsd),
          paymentCurrency:
            data.paymentCurrency || data.declaredValueCurrency || departure.currency,
          exchangeRateFromUsd: toNumberString(data.exchangeRateFromUsd) || String(departure.fallbackUsdRate),
          departureCountry: departure.name,
          departureCity: data.departureCity || departure.cities[0],
          arrivalCountry: arrival.name,
          arrivalCity: data.arrivalCity || arrival.cities[0],
          recipientName: data.recipientName ?? '',
          recipientPhone: data.recipientPhone ?? '',
          insuranceLevel: data.insuranceLevel ?? 'none',
          photoUrls: (data.photoUrls ?? []).join(', '),
          safeScanVideoUrl: data.safeScanVideoUrl ?? '',
          specialInstructions: data.specialInstructions ?? '',
        });
        setComplianceConfirmed(false);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : translations[language].parcels.edit.errorLoad,
        );
      } finally {
        setLoading(false);
      }
    }

    if (parcelId) {
      loadParcel();
    }
  }, [parcelId]);

  function updateField<K extends keyof ParcelFormState>(
    key: K,
    value: ParcelFormState[K],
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
      declaredValueCurrency: country.currency,
      paymentCurrency: country.currency,
      exchangeRateFromUsd: String(country.fallbackUsdRate),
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

    const weightKg = Number(form.weightKg);
    const declaredValueLocal = Number(form.declaredValueLocal || 0);
    const declaredValueUsd = Number(form.declaredValueUsd || 0);
    const exchangeRateFromUsd = Number(form.exchangeRateFromUsd || 1);

    if (!form.title.trim()) {
      setError(t.errorTitleRequired);
      return;
    }

    if (!complianceConfirmed) {
      setError(t.errorCompliance);
      return;
    }

    if (!Number.isFinite(weightKg) || weightKg <= 0) {
      setError(t.errorWeight);
      return;
    }

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const payload = {
        title: form.title.trim(),
        category: form.category,
        description: form.description.trim(),
        weightKg,
        declaredValueLocal,
        declaredValueCurrency: form.declaredValueCurrency,
        declaredValueUsd,
        paymentCurrency: form.paymentCurrency,
        exchangeRateFromUsd,
        departureCountry: departureCountry.apiValue,
        departureCity: form.departureCity,
        arrivalCountry: arrivalCountry.apiValue,
        arrivalCity: form.arrivalCity,
        recipientName: form.recipientName.trim(),
        recipientPhone: form.recipientPhone.trim(),
        insuranceLevel: form.insuranceLevel,
        photoUrls: form.photoUrls
          .split(',')
          .map((url) => url.trim())
          .filter(Boolean),
        safeScanVideoUrl: form.safeScanVideoUrl.trim(),
        specialInstructions: form.specialInstructions.trim(),
        complianceConfirmed,
      };

      await apiJson(`/parcels/${parcelId}`, {
        method: 'PATCH',
        token,
        body: payload,
      });

      setSuccess(t.successSave);

      setTimeout(() => {
        window.location.href = '/parcels';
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
  // (senderId), pas par un « type de compte ». Tout compte ayant publié le colis
  // peut le modifier.
  const isOwner = Boolean(parcel?.senderId) && parcel?.senderId === user?.id;

  return (
    <main className="parcel-page parcel-create-page parcel-edit-page">
      <AppNavbar subtitle={t.navSubtitle} />

      <section className="parcel-hero">
        <div>
          <span className="eyebrow">{t.eyebrow}</span>
          <h1>{t.title}</h1>
          <p>{t.description}</p>
        </div>

        <div className="parcel-hero-card">
          <span>{t.heroCardLabel}</span>
          <strong>{parcel?.title || t.heroCardLabel}</strong>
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
            <Link href="/parcels" className="btn secondary">
              {t.backToParcels}
            </Link>
          </div>
        ) : null}

        {!loading && isOwner ? (
          <form className="parcel-form-card" onSubmit={handleSubmit}>
            {error ? <p className="form-error">{error}</p> : null}
            {success ? <p className="form-success">{success}</p> : null}

            <div className="form-grid two-columns">
              <label>
                {t.titleLabel}
                <input
                  value={form.title}
                  onChange={(event) => updateField('title', event.target.value)}
                  placeholder={t.titlePlaceholder}
                />
              </label>

              <label>
                {t.categoryLabel}
                <select
                  value={form.category}
                  onChange={(event) => updateField('category', event.target.value)}
                >
                  {(CATEGORY_OPTIONS.includes(
                    form.category as (typeof CATEGORY_OPTIONS)[number],
                  )
                    ? CATEGORY_OPTIONS
                    : [form.category, ...CATEGORY_OPTIONS]
                  ).map((cat) => (
                    <option key={cat} value={cat}>
                      {getParcelCategoryLabel(cat, language)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="full-width">
                {t.descriptionLabel}
                <textarea
                  value={form.description}
                  onChange={(event) =>
                    updateField('description', event.target.value)
                  }
                  rows={4}
                  placeholder={t.descriptionPlaceholder}
                />
              </label>

              <label>
                {t.weightLabel}
                <input
                  type="number"
                  min="0.1"
                  step="0.1"
                  value={form.weightKg}
                  onChange={(event) => updateField('weightKg', event.target.value)}
                />
              </label>

              <label>
                {t.declaredValueLocalLabel}
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.declaredValueLocal}
                  onChange={(event) =>
                    updateField('declaredValueLocal', event.target.value)
                  }
                />
              </label>

              <label>
                {t.declaredValueCurrencyLabel}
                <input
                  value={form.declaredValueCurrency}
                  onChange={(event) =>
                    updateField('declaredValueCurrency', event.target.value)
                  }
                />
              </label>

              <label>
                {t.declaredValueUsdLabel}
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.declaredValueUsd}
                  onChange={(event) =>
                    updateField('declaredValueUsd', event.target.value)
                  }
                />
              </label>

              <label>
                {t.paymentCurrencyLabel}
                <input
                  value={form.paymentCurrency}
                  onChange={(event) =>
                    updateField('paymentCurrency', event.target.value)
                  }
                />
              </label>

              <label>
                {t.exchangeRateLabel}
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.exchangeRateFromUsd}
                  onChange={(event) =>
                    updateField('exchangeRateFromUsd', event.target.value)
                  }
                />
              </label>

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
                {t.recipientNameLabel}
                <input
                  value={form.recipientName}
                  onChange={(event) =>
                    updateField('recipientName', event.target.value)
                  }
                  placeholder={t.recipientNamePlaceholder}
                />
              </label>

              <label>
                {t.recipientPhoneLabel}
                <input
                  value={form.recipientPhone}
                  onChange={(event) =>
                    updateField('recipientPhone', event.target.value)
                  }
                  placeholder={`${arrivalCountry.phonePrefix} ...`}
                />
              </label>

              <label>
                {t.insuranceLabel}
                <select
                  value={form.insuranceLevel}
                  onChange={(event) =>
                    updateField('insuranceLevel', event.target.value)
                  }
                >
                  {insuranceOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                {t.safeScanLabel}
                <input
                  value={form.safeScanVideoUrl}
                  onChange={(event) =>
                    updateField('safeScanVideoUrl', event.target.value)
                  }
                  placeholder={t.safeScanPlaceholder}
                />
              </label>

              <label className="full-width">
                {t.photosLabel}
                <input
                  value={form.photoUrls}
                  onChange={(event) =>
                    updateField('photoUrls', event.target.value)
                  }
                  placeholder={t.photosPlaceholder}
                />
              </label>

              <label className="full-width">
                {t.specialInstructionsLabel}
                <textarea
                  value={form.specialInstructions}
                  onChange={(event) =>
                    updateField('specialInstructions', event.target.value)
                  }
                  rows={4}
                  placeholder={t.specialInstructionsPlaceholder}
                />
              </label>
            </div>

            <div className="parcel-compliance-card">
              <strong>{t.prohibitedTitle}</strong>

              <p>{t.prohibitedText}</p>

              <label className="parcel-compliance-check">
                <input
                  type="checkbox"
                  checked={complianceConfirmed}
                  onChange={(event) => setComplianceConfirmed(event.target.checked)}
                  required
                />
                <span>{t.complianceCheck}</span>
              </label>
            </div>

            <div className="parcel-form-actions">
              <Link href="/parcels" className="btn secondary">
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
