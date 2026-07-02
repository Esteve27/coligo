'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import {
  apiJson,
  isBlockedAccountStatus,
  saveUserSession,
  type AuthResponse,
} from '../../lib/api';
import { useLanguage } from '../../lib/useLanguage';

const COPY = {
  fr: {
    brandSubtitle: 'Voyages et colis',
    eyebrow: 'Connexion',
    heroTitle: 'Ravi de vous revoir.',
    heroText:
      'Connectez-vous pour suivre vos réservations, publier un colis ou proposer un trajet disponible.',
    cardTitle: 'Connectez-vous à votre compte',
    cardText: 'Entrez vos identifiants pour accéder à votre espace ColiGo.',
    password: 'Mot de passe',
    emailPlaceholder: 'votre@email.com',
    passwordPlaceholder: 'Votre mot de passe',
    submit: 'Connexion',
    loading: 'Connexion...',
    noAccount: 'Pas encore de compte ?',
    createAccount: 'Créer un compte',
    showPassword: 'Afficher',
    hidePassword: 'Masquer',
    highlightSecure: 'Envoi sécurisé',
    highlightVerified: 'Voyageurs vérifiés',
    highlightTracking: 'Suivi des réservations',
    miniCardWeight: '2,4 kg',
    miniCardVerified: 'Voyageur vérifié',
    miniCardSecure: 'Réservation sécurisée',
    frontendOnly:
      'La session active était un compte back-office. Connectez-vous ici avec un compte expéditeur ou voyageur.',
    fallbackError: 'Connexion impossible.',
  },
  en: {
    brandSubtitle: 'Trips and parcels',
    eyebrow: 'Login',
    heroTitle: 'Welcome back.',
    heroText:
      'Sign in to track your bookings, publish a parcel or offer an available trip.',
    cardTitle: 'Log in to your account',
    cardText: 'Enter your credentials to access your ColiGo space.',
    password: 'Password',
    emailPlaceholder: 'your@email.com',
    passwordPlaceholder: 'Your password',
    submit: 'Log in',
    loading: 'Logging in...',
    noAccount: 'No account yet?',
    createAccount: 'Create an account',
    showPassword: 'Show',
    hidePassword: 'Hide',
    highlightSecure: 'Secure sending',
    highlightVerified: 'Verified travelers',
    highlightTracking: 'Booking tracking',
    miniCardWeight: '2.4 kg',
    miniCardVerified: 'Verified traveler',
    miniCardSecure: 'Secure booking',
    frontendOnly:
      'The active session was a back-office account. Log in here with a sender or traveler account.',
    fallbackError: 'Unable to log in.',
  },
} as const;

function AuthHighlightIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 12.5 10 17 19 7"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function translateApiError(message: string, language: 'fr' | 'en') {
  const normalized = message.toLowerCase();

  if (normalized.includes('invalid') || normalized.includes('unauthorized')) {
    return language === 'fr'
      ? 'Email ou mot de passe incorrect.'
      : 'Incorrect email or password.';
  }

  if (normalized.includes('blocked') || normalized.includes('suspended')) {
    return language === 'fr'
      ? 'Votre compte est temporairement restreint. Contactez le support ColiGo.'
      : 'Your account is temporarily restricted. Contact ColiGo support.';
  }

  return message;
}

export default function LoginPage() {
  const { language } = useLanguage();
  const t = COPY[language];

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);

    if (params.get('frontendOnly') === '1') {
      setError(COPY[language].frontendOnly);
    }
  }, [language]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setLoading(true);
    setError('');

    try {
      const response = await apiJson<AuthResponse>('/auth/login', {
        method: 'POST',
        body: {
          email,
          password,
        },
      });

      saveUserSession(response);

      if (isBlockedAccountStatus(response.user?.accountStatus)) {
        window.location.href = '/account?blocked=1';
        return;
      }

      window.location.href = '/account';
    } catch (err) {
      setError(
        err instanceof Error
          ? translateApiError(err.message, language)
          : COPY[language].fallbackError,
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page" data-coligo-no-translate>
      <section className="auth-hero">
        <Link href="/" className="auth-brand" aria-label="ColiGo">
          <span className="brand-mark">C</span>
          <span className="auth-brand-copy">
            <strong>ColiGo</strong>
            <small>{t.brandSubtitle}</small>
          </span>
        </Link>

        <div className="auth-hero-body">
          <div>
            <span className="eyebrow">{t.eyebrow}</span>
            <h1>{t.heroTitle}</h1>
            <p>{t.heroText}</p>
          </div>

          <div className="auth-hero-card">
            <div className="auth-route-row">
              <span className="auth-route-chip">Canada</span>
              <span className="auth-route-arrow" aria-hidden="true">→</span>
              <span className="auth-route-chip">France</span>
            </div>

            <p className="auth-hero-card-weight">{t.miniCardWeight}</p>

            <div className="auth-trust-row">
              <AuthHighlightIcon />
              {t.miniCardVerified}
            </div>

            <div className="auth-trust-row">
              <AuthHighlightIcon />
              {t.miniCardSecure}
            </div>
          </div>

          <ul className="auth-hero-highlights">
            <li className="auth-hero-highlight-item">
              <span className="auth-hero-highlight-icon">
                <AuthHighlightIcon />
              </span>
              {t.highlightSecure}
            </li>
            <li className="auth-hero-highlight-item">
              <span className="auth-hero-highlight-icon">
                <AuthHighlightIcon />
              </span>
              {t.highlightVerified}
            </li>
            <li className="auth-hero-highlight-item">
              <span className="auth-hero-highlight-icon">
                <AuthHighlightIcon />
              </span>
              {t.highlightTracking}
            </li>
          </ul>
        </div>
      </section>

      <section className="auth-card">
        <div className="auth-card-header">
          <h2>{t.cardTitle}</h2>
          <p>{t.cardText}</p>
        </div>

        <form onSubmit={login} className="auth-form">
          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={t.emailPlaceholder}
              autoComplete="email"
              required
            />
          </label>

          <label>
            {t.password}
            <div className="password-field">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={t.passwordPlaceholder}
                autoComplete="current-password"
                required
              />

              <button
                type="button"
                onClick={() => setShowPassword((current) => !current)}
              >
                {showPassword ? t.hidePassword : t.showPassword}
              </button>
            </div>
          </label>

          {error ? <p className="form-error">{error}</p> : null}

          <button className="btn primary auth-submit" disabled={loading} type="submit">
            {loading ? t.loading : t.submit}
          </button>
        </form>

        <p className="auth-switch">
          {t.noAccount}{' '}
          <Link href="/register">{t.createAccount}</Link>
        </p>
      </section>
    </main>
  );
}
