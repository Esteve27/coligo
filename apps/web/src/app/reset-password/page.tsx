'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { apiJson } from '../../lib/api';
import { useLanguage } from '../../lib/useLanguage';

const COPY = {
  fr: {
    heroTitle: 'Nouveau mot de passe',
    cardTitle: 'Choisissez un nouveau mot de passe',
    cardText: 'Votre lien est valide 45 minutes et à usage unique.',
    password: 'Nouveau mot de passe',
    passwordPlaceholder: 'Au moins 8 caractères',
    submit: 'Mettre à jour',
    loading: 'Mise à jour...',
    backToLogin: 'Retour à la connexion',
    missingToken:
      'Lien invalide : aucun jeton de réinitialisation. Refaites une demande.',
    fallbackError: 'Réinitialisation impossible.',
    showPassword: 'Afficher',
    hidePassword: 'Masquer',
  },
  en: {
    heroTitle: 'New password',
    cardTitle: 'Choose a new password',
    cardText: 'Your link is valid for 45 minutes and single-use.',
    password: 'New password',
    passwordPlaceholder: 'At least 8 characters',
    submit: 'Update',
    loading: 'Updating...',
    backToLogin: 'Back to login',
    missingToken: 'Invalid link: no reset token. Please request a new one.',
    fallbackError: 'Unable to reset password.',
    showPassword: 'Show',
    hidePassword: 'Hide',
  },
} as const;

export default function ResetPasswordPage() {
  const { language } = useLanguage();
  const t = COPY[language];

  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setToken(params.get('token') ?? '');
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!token) {
      setError(t.missingToken);
      return;
    }

    setLoading(true);
    setError('');
    setMessage('');

    try {
      const response = await apiJson<{ message?: string }>(
        '/auth/reset-password',
        { method: 'POST', body: { token, password } },
      );

      setMessage(
        response.message ??
          (language === 'fr'
            ? 'Mot de passe mis à jour. Vous pouvez vous reconnecter.'
            : 'Password updated. You can log in again.'),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : t.fallbackError);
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

          {message ? (
            <>
              <p className="form-success">{message}</p>
              <p className="auth-switch">
                <Link href="/login">{t.backToLogin}</Link>
              </p>
            </>
          ) : (
            <form onSubmit={submit} className="auth-form">
              <label>
                {t.password}
                <div className="password-field">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder={t.passwordPlaceholder}
                    autoComplete="new-password"
                    minLength={8}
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

              <button
                className="btn primary auth-submit"
                disabled={loading}
                type="submit"
              >
                {loading ? t.loading : t.submit}
              </button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
