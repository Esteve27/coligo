'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  apiJson,
  getUserProfile,
  getUserToken,
  type AuthUser,
} from '../../../lib/api';
import { translations } from '../../../lib/i18n';
import { useLanguage } from '../../../lib/useLanguage';
import AppNavbar from '../../components/AppNavbar';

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

const countries: CountryOption[] = [
  {
    name: 'Canada',
    apiValue: 'Canada',
    currency: 'CAD',
    currencyLabel: 'dollar canadien',
    fallbackUsdRate: 1.36,
    phonePrefix: '+1',
    cities: [
      'Montréal - YUL',
      'Québec - YQB',
      'Toronto - YYZ',
      'Ottawa - YOW',
    ],
  },
  {
    name: 'France',
    apiValue: 'France',
    currency: 'EUR',
    currencyLabel: 'euro',
    fallbackUsdRate: 0.92,
    phonePrefix: '+33',
    cities: [
      'Paris - CDG',
      'Paris - ORY',
      'Lyon - LYS',
      'Marseille - MRS',
    ],
  },
  {
    name: 'Belgique',
    apiValue: 'Belgium',
    currency: 'EUR',
    currencyLabel: 'euro',
    fallbackUsdRate: 0.92,
    phonePrefix: '+32',
    cities: [
      'Bruxelles - BRU',
      'Charleroi - CRL',
      'Liège - LGG',
      'Anvers - ANR',
    ],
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
    cities: [
      'Dakar - DSS',
      'Cap Skirring - CSK',
    ],
  },
  {
    name: 'Cameroun',
    apiValue: 'Cameroon',
    currency: 'XAF',
    currencyLabel: 'franc CFA BEAC',
    fallbackUsdRate: 565,
    phonePrefix: '+237',
    cities: [
      'Douala - DLA',
      'Yaoundé - NSI',
      'Garoua - GOU',
    ],
  },
  {
    name: 'Cote Ivoire',
    apiValue: "Cote d'Ivoire",
    currency: 'XOF',
    currencyLabel: 'franc CFA BCEAO',
    fallbackUsdRate: 565,
    phonePrefix: '+225',
    cities: [
      'Abidjan - ABJ',
      'Bouaké - BYK',
      'San-Pédro - SPY',
    ],
  },
  {
    name: 'Mali',
    apiValue: 'Mali',
    currency: 'XOF',
    currencyLabel: 'franc CFA BCEAO',
    fallbackUsdRate: 565,
    phonePrefix: '+223',
    cities: [
      'Bamako - BKO',
      'Gao - GAQ',
      'Kayes - KYS',
    ],
  },
  {
    name: 'Togo',
    apiValue: 'Togo',
    currency: 'XOF',
    currencyLabel: 'franc CFA BCEAO',
    fallbackUsdRate: 565,
    phonePrefix: '+228',
    cities: [
      'Lomé - LFW',
      'Niamtougou - LRL',
    ],
  },
  {
    name: 'Burkina Faso',
    apiValue: 'Burkina Faso',
    currency: 'XOF',
    currencyLabel: 'franc CFA BCEAO',
    fallbackUsdRate: 565,
    phonePrefix: '+226',
    cities: [
      'Ouagadougou - OUA',
      'Bobo-Dioulasso - BOY',
    ],
  },
  {
    name: 'Niger',
    apiValue: 'Niger',
    currency: 'XOF',
    currencyLabel: 'franc CFA BCEAO',
    fallbackUsdRate: 565,
    phonePrefix: '+227',
    cities: [
      'Niamey - NIM',
      'Agadez - AJY',
    ],
  },
  {
    name: 'Guinée',
    apiValue: 'Guinea',
    currency: 'GNF',
    currencyLabel: 'franc guinéen',
    fallbackUsdRate: 8600,
    phonePrefix: '+224',
    cities: [
      'Conakry - CKY',
      'Kankan - KNN',
      'Labé - LEK',
    ],
  },
  {
    name: 'Royaume-Uni',
    apiValue: 'United Kingdom',
    currency: 'GBP',
    currencyLabel: 'livre sterling',
    fallbackUsdRate: 0.79,
    phonePrefix: '+44',
    cities: [
      'Londres - LHR',
      'Londres - LGW',
      'Manchester - MAN',
      'Birmingham - BHX',
    ],
  },
  {
    name: 'Allemagne',
    apiValue: 'Germany',
    currency: 'EUR',
    currencyLabel: 'euro',
    fallbackUsdRate: 0.92,
    phonePrefix: '+49',
    cities: [
      'Berlin - BER',
      'Francfort - FRA',
      'Munich - MUC',
      'Düsseldorf - DUS',
    ],
  },
  {
    name: 'Italie',
    apiValue: 'Italy',
    currency: 'EUR',
    currencyLabel: 'euro',
    fallbackUsdRate: 0.92,
    phonePrefix: '+39',
    cities: [
      'Rome - FCO',
      'Milan - MXP',
      'Venise - VCE',
      'Naples - NAP',
    ],
  },
];

type ExchangeApiResponse = {
  result?: string;
  rates?: Record<string, number>;
};

type CreatedParcel = {
  id: string;
  senderId: string;
  status?: string;
};

const DEFAULT_PRICE_PER_KG_USD = 20;
const PLATFORM_FIXED_FEE_USD = 10;
const PLATFORM_COMMISSION_RATE = 0.25;

const categories = [
  'Documents',
  'Clothing',
  'Accessoires',
  'Produits personnels',
  'Petit électronique',
  'Aliments',
  'Other',
];

function getCountry(name: string) {
  return (
    countries.find((country) => country.name === name) ??
    countries.find((country) => country.apiValue === name) ??
    countries[0]
  );
}

function formatMoney(value: number, currency: string, language: 'fr' | 'en') {
  if (!Number.isFinite(value)) {
    return '';
  }

  const locale = language === 'en' ? 'en-US' : 'fr-FR';
  const maximumFractionDigits =
    currency === 'XOF' || currency === 'XAF' ? 0 : 2;

  return `${value.toLocaleString(locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits,
  })} ${currency}`;
}

function translateApiError(message: string, language: 'fr' | 'en') {
  const isEnglish = language === 'en';

  if (message.includes('should not exist')) {
    return isEnglish
      ? 'Some fields are not accepted by the server yet. The parcel backend must be updated.'
      : 'Certains champs ne sont pas encore acceptés par le serveur. Il faut mettre à jour le backend du parcel.';
  }

  if (message.includes('Unsupported country')) {
    return isEnglish
      ? 'This country is not supported by the server yet.'
      : 'Ce pays n’est pas encore reconnu par le serveur.';
  }

  if (message.includes('Unauthorized') || message.includes('401')) {
    return isEnglish
      ? 'Your session has expired. Please log in again.'
      : 'Votre session a expiré. Veuillez vous reconnecter.';
  }

  if (message.includes('Failed to fetch')) {
    return isEnglish
      ? 'Unable to reach the backend. Make sure the backend is running.'
      : 'Impossible de joindre le backend. Vérifiez que le backend est bien démarré.';
  }

  return message;
}

function computeDefaultShippingEstimate(weightKgValue: string) {
  const weightKg = Number(weightKgValue || 0);

  const transportPriceUsd = weightKg * DEFAULT_PRICE_PER_KG_USD;
  const platformFixedFeeUsd = PLATFORM_FIXED_FEE_USD;
  const platformCommissionUsd = transportPriceUsd * PLATFORM_COMMISSION_RATE;
  const platformFeeUsd = platformCommissionUsd + platformFixedFeeUsd;
  const senderTotalUsd = transportPriceUsd + platformFixedFeeUsd;
  const travelerPayoutUsd = transportPriceUsd - platformCommissionUsd;

  return {
    weightKg,
    pricePerKgUsd: DEFAULT_PRICE_PER_KG_USD,
    transportPriceUsd,
    platformFixedFeeUsd,
    platformCommissionUsd,
    platformFeeUsd,
    senderTotalUsd,
    travelerPayoutUsd,
  };
}

export default function NewParcelPage() {
  const { language } = useLanguage();
  const t = translations[language].parcels.new;

  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState('');

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Documents');
  const [description, setDescription] = useState('');
  const [weightKg, setWeightKg] = useState('1');
  const [declaredValueLocal, setDeclaredValueLocal] = useState('');

  const [departureCountry, setDepartureCountry] =
    useState<CountryCode>('Canada');
  const [departureCity, setDepartureCity] = useState('Montréal - YUL');

  const [arrivalCountry, setArrivalCountry] = useState<CountryCode>('Bénin');
  const [arrivalCity, setArrivalCity] = useState('Cotonou - COO');

  const [recipientName, setRecipientName] = useState('');
  const [recipientPhonePrefix, setRecipientPhonePrefix] = useState('+229');
  const [recipientPhoneNumber, setRecipientPhoneNumber] = useState('');

  const [exchangeRates, setExchangeRates] = useState<Record<string, number>>(
    {},
  );
  const [exchangeLoading, setExchangeLoading] = useState(true);
  const [exchangeError, setExchangeError] = useState(false);

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [complianceConfirmed, setComplianceConfirmed] = useState(false);

  const departureCountryData = useMemo(
    () => getCountry(departureCountry),
    [departureCountry],
  );

  const arrivalCountryData = useMemo(
    () => getCountry(arrivalCountry),
    [arrivalCountry],
  );

  const departureRate =
    exchangeRates[departureCountryData.currency] ??
    departureCountryData.fallbackUsdRate;

  const declaredValueLocalNumber = Number(declaredValueLocal || 0);
  const declaredValueUsd =
    departureRate > 0 ? declaredValueLocalNumber / departureRate : 0;

  const shippingEstimate = computeDefaultShippingEstimate(weightKg);
  const estimatedShippingLocal =
    shippingEstimate.senderTotalUsd * departureRate;

  useEffect(() => {
    const currentToken = getUserToken();
    const profile = getUserProfile();

    if (!currentToken) {
      window.location.href = '/login';
      return;
    }

    setToken(currentToken);
    setUser(profile);

    if (!profile || profile.role !== 'sender') {
      setError(translations[language].parcels.new.errorSenderOnly);
      return;
    }

    if (profile.country) {
      const userCountry = getCountry(profile.country);
      setDepartureCountry(userCountry.name);
      setDepartureCity(userCountry.cities[0]);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function loadExchangeRates() {
      setExchangeLoading(true);
      setExchangeError(false);

      try {
        const response = await fetch('https://open.er-api.com/v6/latest/USD', {
          signal: controller.signal,
          cache: 'no-store',
        });

        if (!response.ok) {
          throw new Error('Exchange API error');
        }

        const data = (await response.json()) as ExchangeApiResponse;

        if (!data.rates) {
          throw new Error('Exchange rates missing');
        }

        setExchangeRates(data.rates);
      } catch {
        setExchangeError(true);
      } finally {
        setExchangeLoading(false);
      }
    }

    loadExchangeRates();

    return () => controller.abort();
  }, []);

  function handleDepartureCountryChange(countryName: CountryCode) {
    const selectedCountry = getCountry(countryName);

    setDepartureCountry(selectedCountry.name);
    setDepartureCity(selectedCountry.cities[0]);
  }

  function handleArrivalCountryChange(countryName: CountryCode) {
    const selectedCountry = getCountry(countryName);

    setArrivalCountry(selectedCountry.name);
    setArrivalCity(selectedCountry.cities[0]);
    setRecipientPhonePrefix(selectedCountry.phonePrefix);
  }

  async function createParcel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!user?.id) {
      setError(t.errorNoUser);
      return;
    }

    if (!complianceConfirmed) {
      setError(t.errorNoCompliance);
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    const recipientPhone =
      `${recipientPhonePrefix} ${recipientPhoneNumber}`.trim();

    const payload = {
      senderId: user.id,
      title,
      category,
      description,
      weightKg: Number(weightKg),

      declaredValueLocal: declaredValueLocalNumber,
      declaredValueCurrency: departureCountryData.currency,
      declaredValueUsd: Number(declaredValueUsd.toFixed(2)),

      paymentCurrency: departureCountryData.currency,
      exchangeRateFromUsd: departureRate,

      departureCountry: departureCountryData.apiValue,
      departureCity,
      arrivalCountry: arrivalCountryData.apiValue,
      arrivalCity,

      recipientName,
      recipientPhone,

      complianceConfirmed,
    };

    try {
      const created = await apiJson<CreatedParcel>('/parcels', {
        method: 'POST',
        token,
        body: payload,
      });

      setSuccess(`${t.successPrefix} ${created.id}`);

      setTitle('');
      setDescription('');
      setWeightKg('1');
      setDeclaredValueLocal('');
      setRecipientName('');
      setRecipientPhoneNumber('');
      setComplianceConfirmed(false);
    } catch (err) {
      const message =
        err instanceof Error
          ? translateApiError(err.message, language)
          : t.errorFallback;

      setError(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="parcel-page parcel-create-page">
      <AppNavbar subtitle={t.navSubtitle} />

      <section className="parcel-layout">
        <aside className="parcel-side">
          <div>
            <span className="eyebrow">{t.eyebrow}</span>

            <h1>{t.title}</h1>

            <p>{t.description}</p>
          </div>

          <div className="parcel-summary">
            <div>
              <span>{t.senderLabel}</span>
              <strong>
                {user?.firstName
                  ? `${user.firstName} ${user.lastName ?? ''}`.trim()
                  : t.senderFallback}
              </strong>
            </div>

            <div>
              <span>{t.estimatedLocal} {departureCountryData.currency}</span>
              <strong>
                {formatMoney(
                  estimatedShippingLocal,
                  departureCountryData.currency,
                  language,
                )}
              </strong>
            </div>

            <div>
              <span>{t.estimatedUsd}</span>
              <strong>
                {formatMoney(
                  shippingEstimate.senderTotalUsd,
                  'USD',
                  language,
                )}
              </strong>
            </div>

            <div>
              <span>{t.formula}</span>
              <strong>20 USD/kg + 10 USD</strong>
            </div>

            {exchangeLoading ? (
              <div>
                <span>Conversion</span>
                <strong>{t.conversionLoading}</strong>
              </div>
            ) : null}
          </div>
        </aside>

        <section className="parcel-form-card">
          <div className="auth-card-header">
            <h2>{t.formTitle}</h2>
            <p>{t.formDescription}</p>
          </div>

          <form className="auth-form" onSubmit={createParcel}>
            <label>
              <span className="field-label">
                {t.titleLabel}
                <span className="required-star">*</span>
              </span>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder={t.titlePlaceholder}
                required
              />
            </label>

            <div className="form-grid">
              <label>
                <span className="field-label">
                  {t.categoryLabel}
                  <span className="required-star">*</span>
                </span>
                <select
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  required
                >
                  {categories.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span className="field-label">
                  {t.weightLabel}
                  <span className="required-star">*</span>
                </span>
                <input
                  type="number"
                  min="0.1"
                  step="0.1"
                  value={weightKg}
                  onChange={(event) => setWeightKg(event.target.value)}
                  placeholder="Ex : 2.4"
                  required
                />
              </label>
            </div>

            <div className="form-grid">
              <label>
                <span className="field-label">
                  {t.departureCountryLabel}
                  <span className="required-star">*</span>
                </span>
                <select
                  value={departureCountry}
                  onChange={(event) =>
                    handleDepartureCountryChange(
                      event.target.value as CountryCode,
                    )
                  }
                  required
                >
                  {countries.map((item) => (
                    <option key={item.name} value={item.name}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span className="field-label">
                  {t.departureCityLabel}
                  <span className="required-star">*</span>
                </span>
                <select
                  value={departureCity}
                  onChange={(event) => setDepartureCity(event.target.value)}
                  required
                >
                  {departureCountryData.cities.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="form-grid">
              <label>
                <span className="field-label">
                  {t.arrivalCountryLabel}
                  <span className="required-star">*</span>
                </span>
                <select
                  value={arrivalCountry}
                  onChange={(event) =>
                    handleArrivalCountryChange(
                      event.target.value as CountryCode,
                    )
                  }
                  required
                >
                  {countries.map((item) => (
                    <option key={item.name} value={item.name}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span className="field-label">
                  {t.arrivalCityLabel}
                  <span className="required-star">*</span>
                </span>
                <select
                  value={arrivalCity}
                  onChange={(event) => setArrivalCity(event.target.value)}
                  required
                >
                  {arrivalCountryData.cities.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label>
              <span className="field-label">
                {t.descriptionLabel}
                <span className="required-star">*</span>
              </span>
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder={t.descriptionPlaceholder}
                required
              />
            </label>

            <label>
              <span className="field-label">
                {t.declaredValueLabel} {departureCountryData.currency}
                <span className="required-star">*</span>
              </span>

              <div className="money-input-field">
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={declaredValueLocal}
                  onChange={(event) =>
                    setDeclaredValueLocal(event.target.value)
                  }
                  placeholder={`Ex : 500 ${departureCountryData.currency}`}
                  required
                />
                <span>{departureCountryData.currency}</span>
              </div>
            </label>

            <div className="form-grid">
              <label>
                <span className="field-label">
                  {t.recipientNameLabel}
                  <span className="required-star">*</span>
                </span>
                <input
                  value={recipientName}
                  onChange={(event) => setRecipientName(event.target.value)}
                  placeholder={t.recipientNamePlaceholder}
                  required
                />
              </label>

              <label>
                <span className="field-label">
                  {t.recipientPhoneLabel}
                  <span className="required-star">*</span>
                </span>
                <div className="phone-field">
                  <select
                    value={recipientPhonePrefix}
                    onChange={(event) =>
                      setRecipientPhonePrefix(event.target.value)
                    }
                    required
                  >
                    {countries.map((item) => (
                      <option key={item.phonePrefix} value={item.phonePrefix}>
                        {item.phonePrefix}
                      </option>
                    ))}
                  </select>

                  <input
                    value={recipientPhoneNumber}
                    onChange={(event) =>
                      setRecipientPhoneNumber(event.target.value)
                    }
                    placeholder={t.recipientPhonePlaceholder}
                    required
                  />
                </div>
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

            {error ? <p className="form-error">{error}</p> : null}
            {success ? <p className="form-success">{success}</p> : null}

            <button className="btn primary auth-submit" disabled={loading}>
              {loading ? t.submitLoading : t.submit}
            </button>
          </form>
        </section>
      </section>
    </main>
  );
}
