'use client';

import Link from 'next/link';
import { useLanguage } from '../../../lib/useLanguage';

const COPY = {
  fr: {
    heroTitle: 'Paiement annulé',
    cardTitle: 'Paiement annulé',
    cardText:
      'Votre paiement a été annulé. Aucun montant n’a été prélevé. Vous pouvez réessayer depuis vos réservations.',
    backToBookings: 'Retour à mes réservations',
  },
  en: {
    heroTitle: 'Payment cancelled',
    cardTitle: 'Payment cancelled',
    cardText:
      'Your payment was cancelled. No amount was charged. You can try again from your bookings.',
    backToBookings: 'Back to my bookings',
  },
} as const;

export default function PaymentCancelPage() {
  const { language } = useLanguage();
  const t = COPY[language];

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
          <p className="auth-switch">
            <Link href="/bookings">{t.backToBookings}</Link>
          </p>
        </section>
      </div>
    </main>
  );
}
