'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiJson } from '../../lib/api';
import { useLanguage } from '../../lib/useLanguage';

const COPY = {
  fr: {
    heroTitle: 'Vérification de l’email',
    verifying: 'Vérification en cours...',
    successTitle: 'Adresse email vérifiée',
    successText: 'Merci, votre adresse email est confirmée.',
    errorTitle: 'Vérification impossible',
    missingToken: 'Lien invalide : aucun jeton de vérification.',
    fallbackError: 'Lien invalide ou expiré. Demandez un nouveau lien.',
    backToAccount: 'Aller à mon espace',
    backToLogin: 'Se connecter',
  },
  en: {
    heroTitle: 'Email verification',
    verifying: 'Verifying...',
    successTitle: 'Email address verified',
    successText: 'Thank you, your email address is confirmed.',
    errorTitle: 'Verification failed',
    missingToken: 'Invalid link: no verification token.',
    fallbackError: 'Invalid or expired link. Request a new one.',
    backToAccount: 'Go to my account',
    backToLogin: 'Log in',
  },
} as const;

type Status = 'verifying' | 'success' | 'error';

export default function VerifyEmailPage() {
  const { language } = useLanguage();
  const t = COPY[language];

  const [status, setStatus] = useState<Status>('verifying');
  const [error, setError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token') ?? '';

    if (!token) {
      setStatus('error');
      setError(t.missingToken);
      return;
    }

    apiJson('/auth/verify-email', { method: 'POST', body: { token } })
      .then(() => setStatus('success'))
      .catch((err: unknown) => {
        setStatus('error');
        setError(err instanceof Error ? err.message : t.fallbackError);
      });
    // Volontairement exécuté une seule fois au montage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main className="auth-screen" data-coligo-no-translate>
      <div className="auth-page">
        <section className="auth-hero">
          <h1>{t.heroTitle}</h1>
        </section>

        <section className="auth-card">
          {status === 'verifying' ? (
            <p>{t.verifying}</p>
          ) : status === 'success' ? (
            <>
              <div className="auth-card-header">
                <h2>{t.successTitle}</h2>
                <p>{t.successText}</p>
              </div>
              <p className="auth-switch">
                <Link href="/account">{t.backToAccount}</Link>
              </p>
            </>
          ) : (
            <>
              <div className="auth-card-header">
                <h2>{t.errorTitle}</h2>
                <p className="form-error">{error}</p>
              </div>
              <p className="auth-switch">
                <Link href="/login">{t.backToLogin}</Link>
              </p>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
