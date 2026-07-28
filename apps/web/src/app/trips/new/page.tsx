'use client';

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
import {
  DEFAULT_PRICE_PER_KG_USD,
  PLATFORM_FIXED_FEE_USD,
  PLATFORM_COMMISSION_RATE,
  PRICING_CURRENCY,
} from '../../../lib/pricing';

type PricingMode = 'default' | 'custom';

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

type CreatedTrip = {
  id: string;
  travelerId: string;
  status?: string;
};

function getCountry(name: string) {
  return (
    countries.find((country) => country.name === name) ??
    countries.find((country) => country.apiValue === name) ??
    countries[0]
  );
}

function getTodayDate() {
  return new Date().toISOString().slice(0, 10);
}

function roundMoney(value: number) {
  return Number(value.toFixed(2));
}

function formatMoney(value: number, language: 'fr' | 'en') {
  const locale = language === 'en' ? 'en-US' : 'fr-FR';

  if (!Number.isFinite(value)) {
    return `— ${PRICING_CURRENCY}`;
  }

  return `${value.toLocaleString(locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} ${PRICING_CURRENCY}`;
}

function translateApiError(message: string, language: 'fr' | 'en') {
  const isEnglish = language === 'en';

  if (message.includes('should not exist')) {
    return isEnglish
      ? 'Some fields are not accepted by the server yet. The trip backend must be updated.'
      : 'Certains champs ne sont pas encore acceptés par le serveur. Il faut mettre à jour le backend des trajets.';
  }

  if (message.includes('Unsupported country')) {
    return isEnglish
      ? 'This country is not supported by the server yet.'
      : "Ce pays n'est pas encore reconnu par le serveur.";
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

function getEffectivePricePerKgUsd(
  pricingMode: PricingMode,
  customPricePerKgUsd: string,
) {
  if (pricingMode === 'default') {
    return DEFAULT_PRICE_PER_KG_USD;
  }

  const customPrice = Number(customPricePerKgUsd || 0);

  if (!Number.isFinite(customPrice) || customPrice <= 0) {
    return 0;
  }

  return customPrice;
}

function computeTripPricing(
  availableWeightKgValue: string,
  pricingMode: PricingMode,
  customPricePerKgUsd: string,
) {
  const availableWeightKg = Number(availableWeightKgValue || 0);
  const pricePerKgUsd = getEffectivePricePerKgUsd(
    pricingMode,
    customPricePerKgUsd,
  );

  const transportPriceUsd = availableWeightKg * pricePerKgUsd;
  const platformFixedFeeUsd = PLATFORM_FIXED_FEE_USD;
  const platformCommissionUsd =
    transportPriceUsd * PLATFORM_COMMISSION_RATE;
  const platformFeeUsd = platformCommissionUsd + platformFixedFeeUsd;
  const senderTotalUsd = transportPriceUsd + platformFixedFeeUsd;
  const travelerPayoutUsd = transportPriceUsd - platformCommissionUsd;

  return {
    availableWeightKg,
    pricePerKgUsd: roundMoney(pricePerKgUsd),
    transportPriceUsd: roundMoney(transportPriceUsd),
    platformFixedFeeUsd: roundMoney(platformFixedFeeUsd),
    platformCommissionUsd: roundMoney(platformCommissionUsd),
    platformCommissionRate: PLATFORM_COMMISSION_RATE,
    platformFeeUsd: roundMoney(platformFeeUsd),
    senderTotalUsd: roundMoney(senderTotalUsd),
    travelerPayoutUsd: roundMoney(travelerPayoutUsd),
  };
}

export default function NewTripPage() {
  const { language } = useLanguage();
  const t = translations[language].trips.new;

  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState('');

  const [departureCountry, setDepartureCountry] =
    useState<CountryCode>('Canada');
  const [departureCity, setDepartureCity] = useState('Montréal - YUL');

  const [arrivalCountry, setArrivalCountry] = useState<CountryCode>('Bénin');
  const [arrivalCity, setArrivalCity] = useState('Cotonou - COO');

  const [departureDate, setDepartureDate] = useState(getTodayDate());
  const [arrivalDate, setArrivalDate] = useState(getTodayDate());

  const [availableWeightKg, setAvailableWeightKg] = useState('5');
  const [pricingMode, setPricingMode] = useState<PricingMode>('default');
  const [customPricePerKgUsd, setCustomPricePerKgUsd] = useState('');
  const [notes, setNotes] = useState('');

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const departureCountryData = useMemo(
    () => getCountry(departureCountry),
    [departureCountry],
  );

  const arrivalCountryData = useMemo(
    () => getCountry(arrivalCountry),
    [arrivalCountry],
  );

  const pricing = computeTripPricing(
    availableWeightKg,
    pricingMode,
    customPricePerKgUsd,
  );

  useEffect(() => {
    const currentToken = getUserToken();
    const profile = getUserProfile();

    if (!currentToken) {
      window.location.href = '/login';
      return;
    }

    setToken(currentToken);
    setUser(profile);

    if (profile?.country) {
      const userCountry = getCountry(profile.country);
      setDepartureCountry(userCountry.name);
      setDepartureCity(userCountry.cities[0]);
    }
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
  }

  async function createTrip(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!user?.id) {
      setError(t.errorNoUser);
      return;
    }

    // Compte unique (PHASE 64-G) : tout compte ColiTrip peut publier un trajet —
    // plus de blocage « type de compte » voyageur. Le backend applique la seule
    // exigence réelle (identité KYC vérifiée) et renvoie un blocage clair sinon.

    if (pricing.availableWeightKg <= 0) {
      setError(t.errorWeight);
      return;
    }

    if (pricingMode === 'custom' && pricing.pricePerKgUsd <= 0) {
      setError(t.errorCustomPrice);
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    const payload = {
      travelerId: user.id,

      departureCountry: departureCountryData.apiValue,
      departureCity,
      arrivalCountry: arrivalCountryData.apiValue,
      arrivalCity,

      departureDate,
      arrivalDate,

      availableWeightKg: pricing.availableWeightKg,

      pricePerKgLocal: pricing.pricePerKgUsd,
      pricePerKgCurrency: PRICING_CURRENCY,
      pricePerKgUsd: pricing.pricePerKgUsd,

      grossAmountLocal: pricing.senderTotalUsd,
      platformCommissionRate: pricing.platformCommissionRate,
      platformFeeLocal: pricing.platformFeeUsd,
      travelerPayoutLocal: pricing.travelerPayoutUsd,

      grossAmountUsd: pricing.senderTotalUsd,
      platformFeeUsd: pricing.platformFeeUsd,
      travelerPayoutUsd: pricing.travelerPayoutUsd,

      paymentCurrency: PRICING_CURRENCY,
      exchangeRateFromUsd: 1,

      notes,
    };

    try {
      const created = await apiJson<CreatedTrip>('/trips', {
        method: 'POST',
        token,
        body: payload,
      });

      setSuccess(`${t.successPrefix} ${created.id}`);

      setAvailableWeightKg('5');
      setPricingMode('default');
      setCustomPricePerKgUsd('');
      setNotes('');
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
    <main className="parcel-page trip-create-page">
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
              <span>{t.travelerLabel}</span>
              <strong>
                {user?.firstName
                  ? `${user.firstName} ${user.lastName ?? ''}`.trim()
                  : t.travelerFallback}
              </strong>
            </div>

            <div>
              <span>{t.estimatedSenderTotal}</span>
              <strong>{formatMoney(pricing.senderTotalUsd, language)}</strong>
            </div>

            <div>
              <span>{t.estimatedPayout}</span>
              <strong>{formatMoney(pricing.travelerPayoutUsd, language)}</strong>
            </div>

            <div>
              <span>{t.platformFeeTotal}</span>
              <strong>{formatMoney(pricing.platformFeeUsd, language)}</strong>
            </div>

            <div>
              <span>{t.appliedRate}</span>
              <strong>{formatMoney(pricing.pricePerKgUsd, language)}/kg</strong>
            </div>
          </div>
        </aside>

        <section className="parcel-form-card">
          <div className="auth-card-header">
            <h2>{t.formTitle}</h2>

            <p>{t.formDescription}</p>
          </div>

          <form className="auth-form" onSubmit={createTrip}>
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

            <div className="form-grid">
              <label>
                <span className="field-label">
                  {t.departureDateLabel}
                  <span className="required-star">*</span>
                </span>

                <input
                  type="date"
                  value={departureDate}
                  onChange={(event) => setDepartureDate(event.target.value)}
                  required
                />
              </label>

              <label>
                <span className="field-label">
                  {t.arrivalDateLabel}
                  <span className="required-star">*</span>
                </span>

                <input
                  type="date"
                  value={arrivalDate}
                  onChange={(event) => setArrivalDate(event.target.value)}
                  required
                />
              </label>
            </div>

            <label>
              <span className="field-label">
                {t.weightLabel}
                <span className="required-star">*</span>
              </span>

              <input
                type="number"
                min="0.1"
                step="0.1"
                value={availableWeightKg}
                onChange={(event) => setAvailableWeightKg(event.target.value)}
                placeholder="Ex : 10"
                required
              />
            </label>

            <div className="form-grid">
              <label>
                <span className="field-label">
                  {t.rateModeLabel}
                  <span className="required-star">*</span>
                </span>

                <select
                  value={pricingMode}
                  onChange={(event) =>
                    setPricingMode(event.target.value as PricingMode)
                  }
                  required
                >
                  <option value="default">{t.rateModeDefault}</option>
                  <option value="custom">{t.rateModeCustom}</option>
                </select>
              </label>

              <label>
                <span className="field-label">
                  {t.customPriceLabel}
                  {pricingMode === 'custom' ? (
                    <span className="required-star">*</span>
                  ) : null}
                </span>

                <div className="money-input-field">
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={customPricePerKgUsd}
                    onChange={(event) =>
                      setCustomPricePerKgUsd(event.target.value)
                    }
                    placeholder="Ex : 25 USD"
                    disabled={pricingMode === 'default'}
                    required={pricingMode === 'custom'}
                  />
                  <span>USD</span>
                </div>
              </label>
            </div>

            <label>
              <span className="field-label">{t.notesLabel}</span>

              <textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder={t.notesPlaceholder}
              />
            </label>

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
