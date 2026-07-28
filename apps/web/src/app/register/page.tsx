'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import {
  apiJson,
  saveUserSession,
  type AuthResponse,
  type RegisterPayload,
} from '../../lib/api';
import { useLanguage } from '../../lib/useLanguage';

function tr(language: 'fr' | 'en', fr: string, en: string) {
  return language === 'fr' ? fr : en;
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

export default function RegisterPage() {
  const { language } = useLanguage();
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
    <main className="auth-screen" data-coligo-no-translate>
      <div className="auth-page register-page-premium">
      <section className="auth-hero">
        <h1>{tr(language, 'Rejoignez ColiTrip.', 'Join ColiTrip.')}</h1>
      </section>

      <section className="auth-card">
        <div className="auth-card-header">
          <h2>{tr(language, 'Créez votre compte ColiTrip', 'Create your ColiTrip account')}</h2>
          <p>
            {tr(
              language,
              'Un seul compte : envoyez des colis et publiez des trajets.',
              'One account: send parcels and publish trips.',
            )}
          </p>
        </div>

        <div className="register-single-account-note">
          <p>
            {tr(
              language,
              'Avec votre compte ColiTrip, vous pouvez à la fois envoyer un colis et publier un trajet. Pas besoin de créer deux comptes.',
              'With your ColiTrip account you can both send a parcel and publish a trip. No need to create two accounts.',
            )}
          </p>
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
      </div>
    </main>
  );
}
