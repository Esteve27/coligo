'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiJson } from '../../../lib/api';
import { useLanguage } from '../../../lib/useLanguage';

const COPY = {
  fr: {
    heroTitle: 'Paiement',
    confirming: 'Confirmation de votre paiement en cours...',
    confirmedTitle: 'Paiement confirmé',
    confirmedText: 'Merci, votre paiement a bien été confirmé.',
    pendingTitle: 'Paiement en cours de confirmation',
    pendingText:
      'Votre paiement est en cours de traitement. Vous recevrez une confirmation dès qu’il sera validé.',
    errorTitle: 'Confirmation impossible',
    missingSession: 'Aucune session de paiement à confirmer.',
    fallbackError:
      'Impossible de confirmer automatiquement. Le webhook Stripe finalisera le paiement.',
    backToBookings: 'Voir mes réservations',
  },
  en: {
    heroTitle: 'Payment',
    confirming: 'Confirming your payment...',
    confirmedTitle: 'Payment confirmed',
    confirmedText: 'Thank you, your payment has been confirmed.',
    pendingTitle: 'Payment being confirmed',
    pendingText:
      'Your payment is being processed. You will receive a confirmation once it is validated.',
    errorTitle: 'Confirmation failed',
    missingSession: 'No payment session to confirm.',
    fallbackError:
      'Automatic confirmation failed. The Stripe webhook will finalize the payment.',
    backToBookings: 'View my bookings',
  },
} as const;

type Status = 'confirming' | 'confirmed' | 'pending' | 'error';

export default function PaymentSuccessPage() {
  const { language } = useLanguage();
  const t = COPY[language];

  const [status, setStatus] = useState<Status>('confirming');
  const [error, setError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get('session_id');

    if (!sessionId) {
      setStatus('error');
      setError(t.missingSession);
      return;
    }

    // Fallback uniquement : le webhook Stripe reste la source de vérité.
    // On ne ré-initie JAMAIS le paiement ici (évite « Seul l'expéditeur… »).
    apiJson<{ paid?: boolean }>('/payments/confirm-checkout-session', {
      method: 'POST',
      body: { sessionId },
    })
      .then((response) => {
        setStatus(response.paid ? 'confirmed' : 'pending');
      })
      .catch(() => {
        // Le webhook finalisera : on affiche « en cours », pas une erreur dure.
        setStatus('pending');
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const title =
    status === 'confirmed'
      ? t.confirmedTitle
      : status === 'error'
        ? t.errorTitle
        : t.pendingTitle;

  return (
    <main className="auth-screen" data-coligo-no-translate>
      <div className="auth-page">
        <section className="auth-hero">
          <h1>{t.heroTitle}</h1>
        </section>

        <section className="auth-card">
          {status === 'confirming' ? (
            <p>{t.confirming}</p>
          ) : (
            <>
              <div className="auth-card-header">
                <h2>{title}</h2>
                <p>
                  {status === 'confirmed'
                    ? t.confirmedText
                    : status === 'error'
                      ? error
                      : t.pendingText}
                </p>
              </div>
              <p className="auth-switch">
                <Link href="/bookings">{t.backToBookings}</Link>
              </p>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
