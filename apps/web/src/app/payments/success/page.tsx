'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiJson } from '../../../lib/api';
import { useLanguage } from '../../../lib/useLanguage';

const COPY = {
  fr: {
    eyebrow: 'Paiement',
    confirming: 'Confirmation de votre paiement en cours...',
    confirmedTitle: 'Paiement confirmé',
    confirmedText: 'Merci, votre paiement a bien été confirmé. Votre réservation est à jour.',
    pendingTitle: 'Paiement en cours de confirmation',
    pendingText:
      'Votre paiement est en cours de traitement. Vous recevrez une confirmation dès qu’il sera validé.',
    errorTitle: 'Confirmation impossible',
    missingSession: 'Aucune session de paiement à confirmer.',
    backToBookings: 'Voir mes réservations',
    backToAccount: 'Mon espace',
  },
  en: {
    eyebrow: 'Payment',
    confirming: 'Confirming your payment...',
    confirmedTitle: 'Payment confirmed',
    confirmedText: 'Thank you, your payment has been confirmed. Your booking is up to date.',
    pendingTitle: 'Payment being confirmed',
    pendingText:
      'Your payment is being processed. You will receive a confirmation once it is validated.',
    errorTitle: 'Confirmation failed',
    missingSession: 'No payment session to confirm.',
    backToBookings: 'View my bookings',
    backToAccount: 'My account',
  },
} as const;

type Status = 'confirming' | 'confirmed' | 'pending' | 'error';

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
      <path d="M8.4 12.1l2.3 2.3 4.9-5.1" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 7.5V12l3 2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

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

  const text =
    status === 'confirmed'
      ? t.confirmedText
      : status === 'error'
        ? error
        : t.pendingText;

  const variantClass =
    status === 'confirmed' ? 'payment-result-confirmed' : 'payment-result-pending';

  return (
    <main className="payment-result-page" data-coligo-no-translate>
      {status === 'confirming' ? (
        <section className="payment-result-card">
          <span className="payment-result-spinner" aria-hidden="true" />
          <p className="payment-result-loading">{t.confirming}</p>
        </section>
      ) : (
        <section className={`payment-result-card ${variantClass}`}>
          <span className="payment-result-icon">
            {status === 'confirmed' ? <CheckIcon /> : <ClockIcon />}
          </span>

          <span className="payment-result-eyebrow">{t.eyebrow}</span>
          <h1>{title}</h1>
          <p>{text}</p>

          <div className="payment-result-actions">
            <Link href="/bookings" className="payment-result-btn primary">
              {t.backToBookings}
            </Link>
            <Link href="/account" className="payment-result-btn">
              {t.backToAccount}
            </Link>
          </div>
        </section>
      )}
    </main>
  );
}
