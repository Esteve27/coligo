'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  apiJson,
  clearUserSession,
  getUserProfile,
  getUserToken,
  resolveStoredFrontendRole,
  type UserRole,
} from '../lib/api';
import type { Language } from '../lib/i18n';
import { translations } from '../lib/i18n';
import { useLanguage } from '../lib/useLanguage';

type CountryEntry = {
  code: string;
  fr: string;
  en: string;
};

type UnreadCountResponse = {
  unread?: number;
  count?: number;
};

const stepIcons = ['box', 'user', 'shield', 'truck'] as const;

const parcelExamples = {
  fr: [
    'Documents administratifs · 1,2 kg',
    'Vêtements légers · 2,4 kg',
    'Petit colis personnel · 1,8 kg',
  ],
  en: [
    'Administrative documents · 1.2 kg',
    'Light clothing · 2.4 kg',
    'Small personal parcel · 1.8 kg',
  ],
} as const;

const countryList: CountryEntry[] = [
  { code: 'ca', fr: 'Canada', en: 'Canada' },
  { code: 'fr', fr: 'France', en: 'France' },
  { code: 'be', fr: 'Belgique', en: 'Belgium' },
  { code: 'bj', fr: 'Bénin', en: 'Benin' },
  { code: 'sn', fr: 'Sénégal', en: 'Senegal' },
  { code: 'cm', fr: 'Cameroun', en: 'Cameroon' },
  { code: 'ci', fr: "Côte d'Ivoire", en: 'Ivory Coast' },
  { code: 'ml', fr: 'Mali', en: 'Mali' },
  { code: 'tg', fr: 'Togo', en: 'Togo' },
  { code: 'bf', fr: 'Burkina Faso', en: 'Burkina Faso' },
  { code: 'ne', fr: 'Niger', en: 'Niger' },
  { code: 'gn', fr: 'Guinée', en: 'Guinea' },
  { code: 'gb', fr: 'Royaume-Uni', en: 'United Kingdom' },
  { code: 'de', fr: 'Allemagne', en: 'Germany' },
  { code: 'it', fr: 'Italie', en: 'Italy' },
];

function HomeIcon({ name }: { name: string }) {
  const commonProps = {
    width: 24,
    height: 24,
    viewBox: '0 0 24 24',
    fill: 'none',
    xmlns: 'http://www.w3.org/2000/svg',
    'aria-hidden': true,
  };

  if (name === 'box') {
    return (
      <svg {...commonProps}>
        <path
          d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M4.7 7.8 12 12l7.3-4.2M12 12v8"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (name === 'user') {
    return (
      <svg {...commonProps}>
        <path
          d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <path
          d="M5 20c.9-4 3.5-6 7-6s6.1 2 7 6"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (name === 'shield') {
    return (
      <svg {...commonProps}>
        <path
          d="M12 3 19 6v5.5c0 4.4-2.8 7.7-7 9.5-4.2-1.8-7-5.1-7-9.5V6l7-3Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="m9 12 2 2 4-4"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (name === 'truck') {
    return (
      <svg {...commonProps}>
        <path
          d="M3 6h11v9H3V6ZM14 9h4l3 3v3h-7V9Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z"
          stroke="currentColor"
          strokeWidth="1.8"
        />
      </svg>
    );
  }

  return (
    <svg {...commonProps}>
      <path
        d="m9 12 2 2 4-4"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

function HomeCheckIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M8.4 12.1l2.3 2.3 4.9-5.1"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function HomeBellIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M18 9.8c0-3.4-2.2-5.8-6-5.8S6 6.4 6 9.8c0 5.3-2 6.2-2 6.2h16s-2-.9-2-6.2Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M9.5 18.5a2.5 2.5 0 0 0 5 0"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function HomePage() {
  const { language, setLanguage } = useLanguage();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [activeRole, setActiveRole] = useState<UserRole>('sender');
  const [parcelIndex, setParcelIndex] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const t = translations[language];

  const heroScene = {
    cardLabel: language === 'fr' ? 'Trajet disponible' : 'Available trip',
    route: 'Montréal · YUL → Cotonou · COO',
    points:
      language === 'fr'
        ? ['Paiement sécurisé', 'Suivi clair', 'Informations protégées']
        : ['Secure payment', 'Clear tracking', 'Protected information'],
  };

  // Badge neutre : espace actif réel, aucun statut de vérification affirmé ici.
  const roleBadgeVariant = isAuthenticated ? 'green' : 'blue';
  const roleBadgeLabel = !isAuthenticated
    ? language === 'fr'
      ? 'Voyageur - Expéditeur'
      : 'Traveler - Sender'
    : activeRole === 'traveler'
      ? language === 'fr'
        ? 'Je suis un voyageur'
        : 'I am a traveler'
      : language === 'fr'
        ? 'Je suis un expéditeur'
        : 'I am a sender';

  const parcelSlides = parcelExamples[language];
  const parcelCarouselLabel = language === 'fr' ? 'Colis disponible' : 'Available parcel';

  const trustDescriptions = {
    fr: [
      'Les profils peuvent être vérifiés afin de renforcer la confiance avant chaque réservation.',
      'Les montants, conditions et étapes restent visibles pour éviter les malentendus.',
      'En cas de problème, un suivi structuré permet de conserver une trace des échanges.',
    ],
    en: [
      'Profiles can be verified to strengthen trust before each booking.',
      'Amounts, terms and steps remain visible to avoid misunderstandings.',
      'If an issue occurs, structured tracking keeps a record of exchanges.',
    ],
  };

  const finalCta = isAuthenticated
    ? {
        title:
          language === 'fr'
            ? 'Continuez depuis votre espace ColiGo.'
            : 'Continue from your ColiGo account.',
        buttonLabel: language === 'fr' ? 'Accéder à mon espace' : 'Go to my account',
        href: '/account',
      }
    : {
        title: language === 'fr' ? 'Commencez avec ColiGo.' : 'Get started with ColiGo.',
        buttonLabel: language === 'fr' ? 'Créer un compte' : 'Create an account',
        href: '/register',
      };

  useEffect(() => {
    const currentToken = getUserToken();

    setIsAuthenticated(Boolean(currentToken));

    // Rôle résolu par le helper existant : profil stocké, puis JWT, puis repli expéditeur.
    setActiveRole(resolveStoredFrontendRole(getUserProfile(), currentToken) ?? 'sender');

    async function refreshUnreadCount(token?: string | null) {
      if (!token) {
        setUnreadCount(0);
        return;
      }

      try {
        const data = await apiJson<UnreadCountResponse>(
          '/notifications/me/unread-count',
          {
            method: 'GET',
            token,
          },
        );

        setUnreadCount(Number(data.unread ?? data.count ?? 0));
      } catch {
        setUnreadCount(0);
      }
    }

    void refreshUnreadCount(currentToken);

    function handleNotificationsUpdated() {
      void refreshUnreadCount(getUserToken());
    }

    window.addEventListener(
      'coligo-notifications-updated',
      handleNotificationsUpdated,
    );

    return () => {
      window.removeEventListener(
        'coligo-notifications-updated',
        handleNotificationsUpdated,
      );
    };
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setParcelIndex((current) => (current + 1) % parcelExamples[language].length);
    }, 3000);

    return () => clearInterval(interval);
  }, [language]);

  function changeLanguage(nextLanguage: Language) {
    setLanguage(nextLanguage);
  }

  function logout() {
    clearUserSession();
    setIsAuthenticated(false);
    setUnreadCount(0);
    window.location.href = '/';
  }

  return (
    <main className="home-v2-page">
      <section className="home-v2-shell">
        <nav className="home-v2-navbar">
          <Link href="/" className="home-v2-brand">
            <span className="home-v2-brand-mark">C</span>

            <span>
              <strong>{t.brand.name}</strong>
              <small>{t.brand.subtitle}</small>
            </span>
          </Link>
          
          <div className="home-v2-nav-actions">
            <div className="home-v2-language-switcher">
              <button
                type="button"
                className={language === 'fr' ? 'active' : ''}
                onClick={() => changeLanguage('fr')}
              >
                Français
              </button>

              <button
                type="button"
                className={language === 'en' ? 'active' : ''}
                onClick={() => changeLanguage('en')}
              >
                English
              </button>
            </div>

            {isAuthenticated ? (
              <>
                <Link
                  key="home-account-link"
                  href="/account"
                  className="home-v2-nav-pill"
                  data-coligo-no-translate="true"
                >
                  {language === 'fr' ? 'Mon espace' : 'My account'}
                </Link>

                <button
                  key="home-logout-button"
                  type="button"
                  className="home-v2-nav-pill"
                  onClick={logout}
                  data-coligo-no-translate="true"
                >
                  {language === 'fr' ? 'Déconnexion' : 'Logout'}
                </button>
                <Link
                  key="home-notifications-link"
                  href="/notifications"
                  className="home-v2-nav-pill home-v2-notification-pill"
                  aria-label={language === 'fr' ? 'Notifications' : 'Notifications'}
                  title={language === 'fr' ? 'Notifications' : 'Notifications'}
                  data-coligo-no-translate="true"
                >
                  <HomeBellIcon />

                  {unreadCount > 0 ? (
                    <strong className="home-v2-notification-badge">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </strong>
                  ) : null}
                </Link>
              </>
            ) : (
              <>
                <Link
                  key="home-login-link"
                  href="/login"
                  className="home-v2-nav-pill"
                  data-coligo-no-translate="true"
                >
                  {language === 'fr' ? 'Connexion' : 'Login'}
                </Link>

                <Link
                  key="home-register-link"
                  href="/register"
                  className="home-v2-nav-pill primary"
                  data-coligo-no-translate="true"
                >
                  {language === 'fr' ? 'Commencer' : 'Get started'}
                </Link>
              </>
            )}
          </div>
        </nav>

        <section className="home-v2-hero">
          <div className="home-v2-hero-content">
            <h1>{t.hero.title}</h1>

            <p>{t.hero.description}</p>

            <div className="home-v2-hero-actions">
              <Link href="/parcels/new" className="home-v2-primary-cta">
                {t.hero.sendParcel}
              </Link>

              <Link href="/trips/new" className="home-v2-secondary-cta">
                {t.hero.becomeTraveler}
              </Link>
            </div>
          </div>

          <div className="home-v2-hero-scene">
            <article className="home-v2-scene-trip">
              <span className="home-v2-scene-label">{heroScene.cardLabel}</span>
              <strong className="home-v2-scene-route">{heroScene.route}</strong>

              <span className={`home-v2-verified-badge ${roleBadgeVariant}`}>
                {roleBadgeLabel}
                <span aria-hidden="true">●</span>
              </span>

              <article className="home-v2-scene-parcel">
                <div className="home-v2-parcel-icon">
                  <HomeIcon name="box" />
                </div>

                <div>
                  <span>{parcelCarouselLabel}</span>
                  <strong key={parcelIndex}>{parcelSlides[parcelIndex]}</strong>

                  <div className="home-v2-scene-parcel-dots">
                    {parcelSlides.map((_, index) => (
                      <span
                        key={index}
                        aria-hidden="true"
                        className={
                          index === parcelIndex
                            ? 'home-v2-scene-parcel-dot active'
                            : 'home-v2-scene-parcel-dot'
                        }
                      />
                    ))}
                  </div>
                </div>
              </article>
            </article>

            <div className="home-v2-scene-footer">
              <ul className="home-v2-scene-points">
                {heroScene.points.map((point) => (
                  <li key={point}>
                    <HomeCheckIcon />
                    {point}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="home-v2-steps-section">
          <div className="home-v2-section-heading">
            <span>{t.stepsSection.eyebrow}</span>
            <h2>{t.stepsSection.title}</h2>
            <p>{t.stepsSection.description}</p>
          </div>

          <div className="home-v2-steps-row">
            {t.stepsSection.steps.map((step, index) => (
              <article className="home-v2-step-card" key={step.title}>
                <span className="home-v2-step-number">{index + 1}</span>

                <div className="home-v2-step-icon">
                  <HomeIcon name={stepIcons[index] ?? 'box'} />
                </div>

                <div>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="home-v2-trust-panel">
          <div className="home-v2-check-list">
            {t.safetySection.panelItems.map((item, index) => (
              <div className="home-v2-check-item" key={item.title}>
                <div className="home-v2-check-icon-wrap">
                  <span className="home-v2-check-icon">
                    <HomeCheckIcon />
                  </span>
                </div>

                <div className="home-v2-check-content">
                  <strong>{item.title}</strong>
                  <p>{trustDescriptions[language][index] ?? item.text}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="home-v2-country-panel">
            <h3>{t.countriesSection.title}</h3>

            <div className="home-v2-country-grid">
              {countryList.map((country) => (
                <span className="home-v2-country-pill" key={country.code}>
                  <img
                    className="home-v2-country-flag-img"
                    src={`https://flagcdn.com/w40/${country.code}.png`}
                    alt={country[language]}
                  />

                  <span className="home-v2-country-name">{country[language]}</span>
                </span>
              ))}
            </div>
          </div>
        </section>

        <section className="home-v2-bottom-cta">
          <div>
            <h2>{finalCta.title}</h2>
          </div>

          <div className="home-v2-bottom-actions">
            <Link href={finalCta.href} className="home-v2-primary-cta white">
              {finalCta.buttonLabel}
            </Link>
          </div>
        </section>
      </section>
    </main>
  );
}
