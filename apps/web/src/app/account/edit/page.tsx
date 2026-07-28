'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import {
  apiJson,
  getFriendlyApiErrorMessage,
  getUserProfile,
  getUserToken,
  refreshUserProfileFromApi,
  type AuthUser,
} from '../../../lib/api';
import { useLanguage } from '../../../lib/useLanguage';
import AppNavbar from '../../components/AppNavbar';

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

export default function AccountEditPage() {
  const { language } = useLanguage();

  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState('Canada');
  const [city, setCity] = useState('');
  const [userId, setUserId] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const token = getUserToken();

    if (!token) {
      window.location.href = '/login';
      return;
    }

    function applyProfile(profile: AuthUser | null) {
      if (!profile) return;
      setUserId(profile.id ?? '');
      setEmail(profile.email ?? '');
      setFirstName(profile.firstName ?? '');
      setLastName(profile.lastName ?? '');
      setPhone(profile.phone ?? '');
      setCountry(profile.country ?? 'Canada');
      setCity(profile.city ?? '');
    }

    // Profil local d'abord (affichage immédiat), puis rafraîchi depuis l'API.
    applyProfile(getUserProfile());
    setReady(true);

    void refreshUserProfileFromApi(token).then((fresh) => {
      if (fresh) applyProfile(fresh);
    });
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!userId) {
      setError(
        tr(
          language,
          'Profil introuvable. Veuillez vous reconnecter.',
          'Profile not found. Please log in again.',
        ),
      );
      return;
    }

    setSaving(true);
    setError('');
    setSuccess(false);

    // Seuls les champs réellement modifiables par un utilisateur (le backend
    // ignore email/rôle/scores pour un compte non-admin).
    const payload = {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      phone: phone.trim(),
      country,
      city: city.trim(),
    };

    try {
      await apiJson(`/users/${userId}`, {
        method: 'PATCH',
        token: getUserToken(),
        body: payload,
      });

      // Rafraîchit le profil local/session pour refléter les changements.
      await refreshUserProfileFromApi(getUserToken());

      setSuccess(true);
    } catch (err) {
      setError(
        getFriendlyApiErrorMessage(
          err,
          tr(
            language,
            'Impossible d’enregistrer vos informations pour le moment.',
            'Unable to save your information right now.',
          ),
        ),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="account-dashboard-page account-edit-page">
      <section className="account-dashboard-shell">
        <AppNavbar subtitle={language === 'fr' ? 'Mon espace' : 'User area'} />

        <div className="account-edit-shell">
          <article className="account-edit-card">
            <div className="account-edit-head">
              <span className="account-edit-eyebrow">
                {tr(language, 'Mon compte', 'My account')}
              </span>
              <h1>{tr(language, 'Modifier mes informations', 'Edit my information')}</h1>
              <p>
                {tr(
                  language,
                  'Mettez à jour les informations de votre compte ColiTrip.',
                  'Update the information of your ColiTrip account.',
                )}
              </p>
            </div>

            {!ready ? (
              <p className="account-edit-loading">
                {tr(language, 'Chargement...', 'Loading...')}
              </p>
            ) : (
              <form onSubmit={save} className="account-edit-form">
                <label className="account-edit-field account-edit-field-readonly">
                  <span>{tr(language, 'Adresse courriel', 'Email address')}</span>
                  <input type="email" value={email} readOnly data-coligo-no-translate />
                  <small>
                    {tr(
                      language,
                      'L’adresse courriel ne peut pas être modifiée depuis cette page.',
                      'The email address cannot be changed from this page.',
                    )}
                  </small>
                </label>

                <div className="account-edit-grid">
                  <label className="account-edit-field">
                    <span>{tr(language, 'Prénom', 'First name')}</span>
                    <input
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      required
                    />
                  </label>

                  <label className="account-edit-field">
                    <span>{tr(language, 'Nom', 'Last name')}</span>
                    <input
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      required
                    />
                  </label>
                </div>

                <label className="account-edit-field">
                  <span>{tr(language, 'Téléphone', 'Phone')}</span>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={tr(language, 'Optionnel', 'Optional')}
                  />
                </label>

                <div className="account-edit-grid">
                  <label className="account-edit-field">
                    <span>{tr(language, 'Pays', 'Country')}</span>
                    <select value={country} onChange={(e) => setCountry(e.target.value)}>
                      {(countries.includes(country) ? countries : [country, ...countries]).map(
                        (item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ),
                      )}
                    </select>
                  </label>

                  <label className="account-edit-field">
                    <span>{tr(language, 'Ville', 'City')}</span>
                    <input value={city} onChange={(e) => setCity(e.target.value)} />
                  </label>
                </div>

                {error ? <p className="form-error account-edit-error">{error}</p> : null}

                {success ? (
                  <div className="account-edit-success">
                    <strong>
                      {tr(language, 'Informations mises à jour.', 'Information updated.')}
                    </strong>
                    <Link href="/account" className="account-edit-btn primary">
                      {tr(language, 'Retour à mon espace', 'Back to my account')}
                    </Link>
                  </div>
                ) : (
                  <div className="account-edit-actions">
                    <button
                      type="submit"
                      className="account-edit-btn primary"
                      disabled={saving}
                    >
                      {saving
                        ? tr(language, 'Enregistrement...', 'Saving...')
                        : tr(language, 'Enregistrer les modifications', 'Save changes')}
                    </button>

                    <Link href="/account" className="account-edit-btn">
                      {tr(language, 'Annuler', 'Cancel')}
                    </Link>
                  </div>
                )}
              </form>
            )}
          </article>
        </div>
      </section>
    </main>
  );
}
