'use client';

import Link from 'next/link';
import { useLanguage } from '../../../lib/useLanguage';

const COPY = {
  fr: {
    eyebrow: 'Paiement',
    title: 'Paiement annulé',
    text: 'Votre paiement a été annulé. Aucun montant n’a été prélevé. Vous pouvez réessayer à tout moment depuis vos réservations.',
    backToBookings: 'Retour à mes réservations',
    backToAccount: 'Mon espace',
  },
  en: {
    eyebrow: 'Payment',
    title: 'Payment cancelled',
    text: 'Your payment was cancelled. No amount was charged. You can try again anytime from your bookings.',
    backToBookings: 'Back to my bookings',
    backToAccount: 'My account',
  },
} as const;

function CancelIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
      <path d="M15 9l-6 6M9 9l6 6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

export default function PaymentCancelPage() {
  const { language } = useLanguage();
  const t = COPY[language];

  return (
    <main className="payment-result-page" data-coligo-no-translate>
      <section className="payment-result-card payment-result-cancel">
        <span className="payment-result-icon">
          <CancelIcon />
        </span>

        <span className="payment-result-eyebrow">{t.eyebrow}</span>
        <h1>{t.title}</h1>
        <p>{t.text}</p>

        <div className="payment-result-actions">
          <Link href="/bookings" className="payment-result-btn primary">
            {t.backToBookings}
          </Link>
          <Link href="/account" className="payment-result-btn">
            {t.backToAccount}
          </Link>
        </div>
      </section>
    </main>
  );
}
