'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { apiJson } from '../../lib/api';
import { useLanguage } from '../../lib/useLanguage';

const COPY = {
  fr: {
    heroTitle: 'Mot de passe oublié',
    cardTitle: 'Réinitialiser votre mot de passe',
    cardText:
      'Entrez votre adresse email. Si un compte existe, vous recevrez un lien de réinitialisation.',
    emailPlaceholder: 'votre@email.com',
    submit: 'Envoyer le lien',
    loading: 'Envoi...',
    backToLogin: 'Retour à la connexion',
    fallbackError: 'Envoi impossible.',
    devHint:
      'En développement, aucun email réel n’est envoyé : le lien apparaît dans les logs serveur (mode console).',
  },
  en: {
    heroTitle: 'Forgot password',
    cardTitle: 'Reset your password',
    cardText:
      'Enter your email address. If an account exists, you will receive a reset link.',
    emailPlaceholder: 'your@email.com',
    submit: 'Send reset link',
    loading: 'Sending...',
    backToLogin: 'Back to login',
    fallbackError: 'Unable to send.',
    devHint:
      'In development no real email is sent: the link appears in the server logs (console mode).',
  },
} as const;

export default function ForgotPasswordPage() {
  const { language } = useLanguage();
  const t = COPY[language];

  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');

    try {
      const response = await apiJson<{ message?: string }>(
        '/auth/forgot-password',
        { method: 'POST', body: { email } },
      );

      setMessage(
        response.message ??
          (language === 'fr'
            ? 'Si un compte existe pour cette adresse, un email a été envoyé.'
            : 'If an account exists for this address, an email was sent.'),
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

          <form onSubmit={submit} className="auth-form">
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

            {error ? <p className="form-error">{error}</p> : null}
            {message ? <p className="form-success">{message}</p> : null}

            <button
              className="btn primary auth-submit"
              disabled={loading}
              type="submit"
            >
              {loading ? t.loading : t.submit}
            </button>
          </form>

          <p className="auth-switch">
            <Link href="/login">{t.backToLogin}</Link>
          </p>
        </section>
      </div>
    </main>
  );
}
