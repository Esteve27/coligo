'use client';

import Link from 'next/link';
import { FormEvent, type ReactNode, useState } from 'react';
import {
  apiJson,
  saveUserSession,
  type AuthResponse,
  type RegisterPayload,
  type UserRole,
} from '../../lib/api';
import { useLanguage } from '../../lib/useLanguage';

function tr(language: 'fr' | 'en', fr: string, en: string) {
  return language === 'fr' ? fr : en;
}

function SenderRoleIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="m12 3 8 4.4v9.2L12 21l-8-4.4V7.4L12 3Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M4.6 7.7 12 12l7.4-4.3M12 12v8.3"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function TravelerRoleIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6.5 7.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM17.5 21.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path
        d="M9 5h3.5a3.5 3.5 0 0 1 0 7H11a3.5 3.5 0 0 0 0 7h4"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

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

const countries = [
  'Canada',
  'France',
  'Belgique',
  'Bénin',
  'Sénégal',
  'Cameroun',
  'Côte d’Ivoire',
];

const roleOptions: Array<{
  value: UserRole;
  titleFr: string;
  titleEn: string;
  descriptionFr: string;
  descriptionEn: string;
  icon: ReactNode;
}> = [
  {
    value: 'sender',
    titleFr: 'Expéditeur',
    titleEn: 'Sender',
    descriptionFr: 'Je veux envoyer des colis.',
    descriptionEn: 'I want to send parcels.',
    icon: <SenderRoleIcon />,
  },
  {
    value: 'traveler',
    titleFr: 'Voyageur',
    titleEn: 'Traveler',
    descriptionFr: 'Je veux proposer mes trajets.',
    descriptionEn: 'I want to publish my trips.',
    icon: <TravelerRoleIcon />,
  },
];

export default function RegisterPage() {
  const { language } = useLanguage();
  const [role, setRole] = useState<UserRole>('sender');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState('Canada');
  const [city, setCity] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setLoading(true);
    setError('');

    const payload: RegisterPayload = {
      firstName,
      lastName,
      email,
      password,
      role,
      country,
      city,
    };

    try {
      const response = await apiJson<AuthResponse>('/auth/register', {
        method: 'POST',
        body: payload,
      });

      saveUserSession(response);
      window.location.href = '/account';
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : tr(
              language,
              'Inscription impossible pour le moment.',
              'Unable to create your account right now.',
            ),
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page register-page-premium" data-coligo-no-translate>
      <section className="auth-hero">
        <Link href="/" className="auth-brand">
          <span className="brand-mark">C</span>
          <span className="auth-brand-copy">
            <strong>ColiGo</strong>
            <small>{tr(language, 'Voyages et colis', 'Trips and parcels')}</small>
          </span>
        </Link>

        <div className="auth-hero-body">
          <div>
            <span className="eyebrow">
              {tr(language, 'Création de compte', 'Account creation')}
            </span>
            <h1>{tr(language, 'Rejoignez ColiGo.', 'Join ColiGo.')}</h1>
            <p>
              {tr(
                language,
                'Envoyez un colis ou proposez un trajet disponible entre les pays desservis par ColiGo.',
                'Send a parcel or offer an available trip between the countries served by ColiGo.',
              )}
            </p>
          </div>

          <div className="auth-hero-card">
            <div className="auth-route-row">
              <span className="auth-route-chip">Canada</span>
              <span className="auth-route-arrow" aria-hidden="true">→</span>
              <span className="auth-route-chip">France</span>
            </div>

            <p className="auth-hero-card-weight">
              {tr(language, '2,4 kg', '2.4 kg')}
            </p>

            <div className="auth-trust-row">
              <AuthHighlightIcon />
              {tr(language, 'Voyageur vérifié', 'Verified traveler')}
            </div>

            <div className="auth-trust-row">
              <AuthHighlightIcon />
              {tr(language, 'Réservation sécurisée', 'Secure booking')}
            </div>
          </div>

          <ul className="auth-hero-highlights">
            <li className="auth-hero-highlight-item">
              <span className="auth-hero-highlight-icon">
                <AuthHighlightIcon />
              </span>
              {tr(language, 'Envoi sécurisé', 'Secure sending')}
            </li>
            <li className="auth-hero-highlight-item">
              <span className="auth-hero-highlight-icon">
                <AuthHighlightIcon />
              </span>
              {tr(language, 'Voyageurs vérifiés', 'Verified travelers')}
            </li>
            <li className="auth-hero-highlight-item">
              <span className="auth-hero-highlight-icon">
                <AuthHighlightIcon />
              </span>
              {tr(language, 'Suivi des réservations', 'Booking tracking')}
            </li>
          </ul>
        </div>
      </section>

      <section className="auth-card">
        <div className="auth-card-header">
          <h2>{tr(language, 'Créez votre compte', 'Create your account')}</h2>
          <p>
            {tr(
              language,
              'Choisissez votre profil, puis renseignez vos informations.',
              'Choose your profile, then enter your information.',
            )}
          </p>
        </div>

        <div
          className="register-role-block"
          aria-label={tr(language, 'Choix du profil ColiGo', 'ColiGo profile selection')}
        >
          <div className="register-role-block-header">
            <span>{tr(language, 'Type de profil', 'Profile type')}</span>
            <small>
              {tr(
                language,
                'Ce choix adapte automatiquement votre espace.',
                'This choice automatically adapts your workspace.',
              )}
            </small>
          </div>

          <div
            className="register-role-selector"
            role="radiogroup"
            aria-label={tr(language, 'Type de profil', 'Profile type')}
          >
            {roleOptions.map((option) => {
              const isActive = role === option.value;

              return (
                <button
                  key={option.value}
                  type="button"
                  className={isActive ? 'register-role-card active' : 'register-role-card'}
                  onClick={() => setRole(option.value)}
                  role="radio"
                  aria-checked={isActive}
                >
                  <span className="register-role-icon" aria-hidden="true">
                    {option.icon}
                  </span>
                  <span className="register-role-copy">
                    <strong>{tr(language, option.titleFr, option.titleEn)}</strong>
                    <small>{tr(language, option.descriptionFr, option.descriptionEn)}</small>
                  </span>
                  <span className="register-role-check" aria-hidden="true">
                    {isActive ? '✓' : ''}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={register} className="auth-form">
          <div className="form-grid">
            <label>
              {tr(language, 'Prénom', 'First name')}
              <input
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
                placeholder={tr(language, 'Votre prénom', 'Your first name')}
                required
              />
            </label>

            <label>
              {tr(language, 'Nom', 'Last name')}
              <input
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
                placeholder={tr(language, 'Votre nom', 'Your last name')}
                required
              />
            </label>
          </div>

          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={tr(language, 'votre@email.com', 'your@email.com')}
              required
            />
          </label>

          <div className="form-grid">
            <label>
              {tr(language, 'Pays', 'Country')}
              <select
                value={country}
                onChange={(event) => setCountry(event.target.value)}
                required
              >
                {countries.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>

            <label>
              {tr(language, 'Ville', 'City')}
              <input
                value={city}
                onChange={(event) => setCity(event.target.value)}
                placeholder={tr(language, 'Votre ville', 'Your city')}
                required
              />
            </label>
          </div>

          <label>
            {tr(language, 'Mot de passe', 'Password')}
            <div className="password-field">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={tr(language, 'Minimum 8 caractères', 'Minimum 8 characters')}
                required
              />

              <button
                type="button"
                onClick={() => setShowPassword((current) => !current)}
              >
                {showPassword
                  ? tr(language, 'Masquer', 'Hide')
                  : tr(language, 'Afficher', 'Show')}
              </button>
            </div>
          </label>

          {error ? <p className="form-error">{error}</p> : null}

          <button className="btn primary auth-submit" disabled={loading}>
            {loading
              ? tr(language, 'Création...', 'Creating...')
              : tr(language, 'Créer mon compte', 'Create my account')}
          </button>
        </form>

        <p className="auth-switch">
          {tr(language, 'Déjà inscrit ?', 'Already registered?')}{' '}
          <Link href="/login">{tr(language, 'Connexion', 'Log in')}</Link>
        </p>
      </section>
    </main>
  );
}
