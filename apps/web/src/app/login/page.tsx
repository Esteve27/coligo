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
    heroTitle: 'Ravi de vous revoir.',
    cardTitle: 'Connectez-vous à votre compte',
    cardText: 'Entrez vos identifiants pour accéder à votre espace ColiGo.',
    password: 'Mot de passe',
    emailPlaceholder: 'votre@email.com',
    passwordPlaceholder: 'Votre mot de passe',
    submit: 'Connexion',
    loading: 'Connexion...',
    noAccount: 'Pas encore de compte ?',
    createAccount: 'Créer un compte',
    forgotPassword: 'Mot de passe oublié ?',
    showPassword: 'Afficher',
    hidePassword: 'Masquer',
    frontendOnly:
      'La session active était un compte back-office. Connectez-vous ici avec un compte expéditeur ou voyageur.',
    fallbackError: 'Connexion impossible.',
  },
  en: {
    brandSubtitle: 'Trips and parcels',
    heroTitle: 'Welcome back.',
    cardTitle: 'Log in to your account',
    cardText: 'Enter your credentials to access your ColiGo space.',
    password: 'Password',
    emailPlaceholder: 'your@email.com',
    passwordPlaceholder: 'Your password',
    submit: 'Log in',
    loading: 'Logging in...',
    noAccount: 'No account yet?',
    createAccount: 'Create an account',
    forgotPassword: 'Forgot password?',
    showPassword: 'Show',
    hidePassword: 'Hide',
    frontendOnly:
      'The active session was a back-office account. Log in here with a sender or traveler account.',
    fallbackError: 'Unable to log in.',
  },
} as const;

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
    <main className="auth-screen" data-coligo-no-translate>
      <div className="auth-page">
      <section className="auth-hero">
        <h1>{t.heroTitle}</h1>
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
          <Link href="/forgot-password">{t.forgotPassword}</Link>
        </p>

        <p className="auth-switch">
          {t.noAccount}{' '}
          <Link href="/register">{t.createAccount}</Link>
        </p>
      </section>
      </div>
    </main>
  );
}
