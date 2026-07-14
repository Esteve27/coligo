'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  apiJson,
  getUserProfile,
  getUserToken,
  resolveStoredFrontendRole,
  type AuthUser,
} from '../../lib/api';
import { useLanguage } from '../../lib/useLanguage';
import AppNavbar from '../components/AppNavbar';

type WalletTransaction = {
  id: string;
  bookingId?: string;
  parcelId?: string;
  tripId?: string;
  amountUsd?: number;
  platformFeeUsd?: number;
  platformCommissionUsd?: number;
  travelerPayoutUsd?: number;
  currency?: string;
  provider?: string;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
};

type WalletResponse = {
  currency: string;
  summary: {
    totalTransactions: number;
    totalGrossUsd: number;
    availableUsd: number;
    pendingUsd: number;
    releasedUsd: number;
    refundedUsd: number;
    inactiveUsd: number;
  };
  transactions: WalletTransaction[];
};

type Language = 'fr' | 'en';

function tr(language: Language, fr: string, en: string) {
  return language === 'fr' ? fr : en;
}

function formatMoney(value: number | undefined, currency = 'USD', language: Language = 'fr') {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '—';
  }

  return `${value.toLocaleString(language === 'fr' ? 'fr-FR' : 'en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} ${currency}`;
}

function formatDateTime(value: string | undefined, language: Language) {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString(language === 'fr' ? 'fr-CA' : 'en-CA', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getPaymentStatusLabel(status: string | undefined, language: Language) {
  const labels: Record<string, { fr: string; en: string }> = {
    pending: { fr: 'En attente', en: 'Pending' },
    requires_action: { fr: 'Action requise', en: 'Action required' },
    paid: {
      fr: 'Payé — en attente de libération',
      en: 'Paid — pending release',
    },
    released: { fr: 'Libéré', en: 'Released' },
    refunded: { fr: 'Remboursé', en: 'Refunded' },
    failed: { fr: 'Échec', en: 'Failed' },
    cancelled: { fr: 'Annulé', en: 'Cancelled' },
  };

  return labels[status ?? 'pending']?.[language] ?? status ?? tr(language, 'En attente', 'Pending');
}

function getWalletBadgeClass(status?: string) {
  const value = status ?? 'pending';

  if (value === 'released') return 'wallet-badge released';
  if (value === 'paid') return 'wallet-badge pending';
  if (value === 'refunded') return 'wallet-badge refunded';
  if (value === 'failed' || value === 'cancelled') return 'wallet-badge failed';

  return 'wallet-badge neutral';
}

function getFirstName(user: AuthUser | null, language: Language) {
  if (!user) return tr(language, 'Voyageur', 'Traveler');

  return user.firstName || user.email || tr(language, 'Voyageur', 'Traveler');
}

function shortenBookingId(id: string | undefined) {
  if (!id) return '—';

  return id.length <= 10 ? `#${id}` : `#${id.slice(0, 8)}`;
}


function createEmptyWallet(currency = 'USD'): WalletResponse {
  return {
    currency,
    summary: {
      totalTransactions: 0,
      totalGrossUsd: 0,
      availableUsd: 0,
      pendingUsd: 0,
      releasedUsd: 0,
      refundedUsd: 0,
      inactiveUsd: 0,
    },
    transactions: [],
  };
}

function normalizeWalletResponse(data: WalletResponse | null | undefined): WalletResponse {
  const fallback = createEmptyWallet(data?.currency ?? 'USD');

  if (!data || typeof data !== 'object') {
    return fallback;
  }

  return {
    currency: data.currency || fallback.currency,
    summary: {
      totalTransactions: Number(data.summary?.totalTransactions ?? 0),
      totalGrossUsd: Number(data.summary?.totalGrossUsd ?? 0),
      availableUsd: Number(data.summary?.availableUsd ?? 0),
      pendingUsd: Number(data.summary?.pendingUsd ?? 0),
      releasedUsd: Number(data.summary?.releasedUsd ?? 0),
      refundedUsd: Number(data.summary?.refundedUsd ?? 0),
      inactiveUsd: Number(data.summary?.inactiveUsd ?? 0),
    },
    transactions: Array.isArray(data.transactions) ? data.transactions : [],
  };
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), timeoutMs);

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

type PayoutStatus =
  | 'payable'
  | 'pending'
  | 'paid'
  | 'failed'
  | 'cancelled'
  | string;

type PayoutItem = {
  id: string;
  bookingId?: string;
  amountUsd?: number | string;
  status?: PayoutStatus;
  providerTransferId?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

function normalizePayouts(data: unknown): PayoutItem[] {
  if (Array.isArray(data)) return data as PayoutItem[];

  if (typeof data === 'object' && data !== null) {
    const wrapped = data as { payouts?: unknown; data?: unknown };

    if (Array.isArray(wrapped.payouts)) return wrapped.payouts as PayoutItem[];
    if (Array.isArray(wrapped.data)) return wrapped.data as PayoutItem[];
  }

  return [];
}

/** « À traiter » et « en traitement » ne sont jamais « payé ». */
function getPayoutStatusLabel(status: PayoutStatus | undefined, language: Language) {
  if (status === 'paid') return tr(language, 'Versement payé', 'Payout paid');

  if (status === 'pending') {
    return tr(language, 'Versement en traitement', 'Payout processing');
  }

  if (status === 'failed') {
    return tr(language, 'Versement échoué', 'Payout failed');
  }

  if (status === 'cancelled') {
    return tr(language, 'Versement annulé', 'Payout cancelled');
  }

  return tr(language, 'Versement à traiter', 'Payout to process');
}

function getPayoutBadgeClass(status: PayoutStatus | undefined) {
  if (status === 'paid') return 'wallet-badge released';
  if (status === 'pending') return 'wallet-badge pending';
  if (status === 'failed' || status === 'cancelled') return 'wallet-badge failed';

  return 'wallet-badge neutral';
}

export default function WalletPage() {
  const { language } = useLanguage();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [wallet, setWallet] = useState<WalletResponse | null>(null);
  const [payouts, setPayouts] = useState<PayoutItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [restrictedToTraveler, setRestrictedToTraveler] = useState(false);

  const transactions = wallet?.transactions ?? [];
  const currency = wallet?.currency ?? 'USD';

  const releasedTransactions = useMemo(() => {
    return transactions.filter((item) => item.status === 'released').length;
  }, [transactions]);

  const payoutSummary = useMemo(() => {
    const sum = (statuses: PayoutStatus[]) =>
      payouts
        .filter((item) => statuses.includes(item.status ?? 'payable'))
        .reduce((total, item) => total + Number(item.amountUsd ?? 0), 0);

    return {
      toProcessUsd: sum(['payable']),
      processingUsd: sum(['pending']),
      paidUsd: sum(['paid']),
      failedCount: payouts.filter((item) => item.status === 'failed').length,
    };
  }, [payouts]);

  useEffect(() => {
    async function loadWallet() {
      const token = getUserToken();
      const profile = getUserProfile();

      if (!token) {
        setLoading(false);
        window.location.href = '/login';
        return;
      }

      setUser(profile);
      setWallet(createEmptyWallet());
      setLoading(true);
      setError('');
      setRestrictedToTraveler(false);

      try {
        const role = resolveStoredFrontendRole(profile, token);

        if (role !== 'traveler') {
          setWallet(createEmptyWallet());
          setRestrictedToTraveler(true);
          return;
        }

        const data = await withTimeout(
          apiJson<WalletResponse>('/payments/me/wallet', {
            method: 'GET',
            token,
          }),
          15000,
          tr(
            language,
            'Le chargement du portefeuille prend trop de temps. Vérifie que l’API est bien lancée, puis réessaie.',
            'Wallet loading is taking too long. Check that the API is running, then try again.',
          ),
        );

        setWallet(normalizeWalletResponse(data));

        // Versements réels : seul le payout dit si l'argent est parti.
        try {
          const payoutsData = await apiJson<unknown>('/payouts', {
            method: 'GET',
            token,
          });

          setPayouts(normalizePayouts(payoutsData));
        } catch {
          setPayouts([]);
        }
      } catch (err) {
        setWallet(createEmptyWallet());
        setError(
          err instanceof Error
            ? err.message
            : tr(language, 'Impossible de charger le portefeuille.', 'Unable to load wallet.'),
        );
      } finally {
        setLoading(false);
      }
    }

    loadWallet();
  }, [language]);

  return (
    <main className="account-page wallet-page" data-coligo-no-translate>
      <AppNavbar subtitle="Wallet" />

      <section className="account-hero wallet-hero">
        <div>
          <span className="eyebrow">{tr(language, 'PORTEFEUILLE', 'WALLET')}</span>

          <h1>{tr(language, 'Vos gains voyageurs.', 'Your traveler earnings.')}</h1>

          <p>
            {tr(
              language,
              'Suivez les paiements de vos livraisons : ceux encore sous séquestre et ceux devenus libérables, dont le versement reste à traiter.',
              'Track the payments for your deliveries: those still held and those now releasable, whose transfer is still to be processed.',
            )}
          </p>
        </div>

        <div className="account-profile-card">
          <span>{tr(language, 'Montant libérable', 'Releasable amount')}</span>
          <strong>
            {formatMoney(wallet?.summary.availableUsd ?? 0, currency, language)}
          </strong>
          <p>
            {tr(
              language,
              `${getFirstName(user, language)}, ce montant est libérable. Le versement sera traité par l'équipe ColiGo : il ne vous a pas encore été transféré.`,
              `${getFirstName(user, language)}, this amount is releasable. The transfer will be processed by the ColiGo team: it has not been sent to you yet.`,
            )}
          </p>
        </div>
      </section>

      {restrictedToTraveler ? (
        <section className="wallet-restricted">
          <div className="empty-state-card wallet-restricted-card">
            <span className="wallet-restricted-eyebrow">
              {tr(language, 'ESPACE VOYAGEUR', 'TRAVELER AREA')}
            </span>
            <h2>
              {tr(language, 'Le portefeuille est réservé aux voyageurs.', 'The wallet is reserved for travelers.')}
            </h2>
            <p>
              {tr(
                language,
                'Seuls les comptes voyageurs reçoivent des gains pour les livraisons. Passez en mode voyageur ou publiez un trajet pour commencer à gagner.',
                'Only traveler accounts receive earnings for deliveries. Switch to traveler mode or publish a trip to start earning.',
              )}
            </p>
            <div className="wallet-restricted-actions">
              <Link href="/account" className="btn primary">
                {tr(language, 'Aller à mon espace', 'Go to my account')}
              </Link>
            </div>
          </div>
        </section>
      ) : (
        <>
          <section className="wallet-summary-grid">
            <article className="wallet-summary-card">
              <span>{tr(language, 'Sous séquestre', 'Held')}</span>
              <strong>
                {formatMoney(wallet?.summary.pendingUsd ?? 0, currency, language)}
              </strong>
              <p>{tr(language, 'Payés par l’expéditeur, pas encore libérables.', 'Paid by the sender, not releasable yet.')}</p>
            </article>

            <article className="wallet-summary-card">
              <span>{tr(language, 'Remboursé / perdu', 'Refunded / lost')}</span>
              <strong>
                {formatMoney(wallet?.summary.refundedUsd ?? 0, currency, language)}
              </strong>
              <p>{tr(language, 'Montants liés aux réservations remboursées.', 'Amounts linked to refunded bookings.')}</p>
            </article>

            <article className="wallet-summary-card">
              <span>{tr(language, 'Non actif', 'Inactive')}</span>
              <strong>
                {formatMoney(wallet?.summary.inactiveUsd ?? 0, currency, language)}
              </strong>
              <p>{tr(language, 'Paiements échoués, annulés ou non finalisés.', 'Failed, cancelled or unfinished payments.')}</p>
            </article>

            <article className="wallet-summary-card">
              <span>{tr(language, 'Transactions', 'Transactions')}</span>
              <strong>{wallet?.summary.totalTransactions ?? 0}</strong>
              <p>
                {tr(
                  language,
                  `${releasedTransactions} paiement(s) libérable(s).`,
                  `${releasedTransactions} releasable payment(s).`,
                )}
              </p>
            </article>
          </section>

          <section className="wallet-payouts-card">
            <div className="wallet-payouts-head">
              <h2>{tr(language, 'Vos versements', 'Your payouts')}</h2>
              <p>
                {tr(
                  language,
                  'Un versement n’est « payé » que lorsque l’équipe ColiGo a réellement exécuté le virement.',
                  'A payout is only “paid” once the ColiGo team has actually executed the transfer.',
                )}
              </p>
            </div>

            <div className="wallet-payouts-summary">
              <div>
                <span>{tr(language, 'À traiter', 'To process')}</span>
                <strong>
                  {formatMoney(payoutSummary.toProcessUsd, currency, language)}
                </strong>
              </div>

              <div>
                <span>{tr(language, 'En traitement', 'Processing')}</span>
                <strong>
                  {formatMoney(payoutSummary.processingUsd, currency, language)}
                </strong>
              </div>

              <div>
                <span>{tr(language, 'Payé', 'Paid')}</span>
                <strong>
                  {formatMoney(payoutSummary.paidUsd, currency, language)}
                </strong>
              </div>

              <div>
                <span>{tr(language, 'Échecs', 'Failed')}</span>
                <strong>{payoutSummary.failedCount}</strong>
              </div>
            </div>

            <div className="wallet-connect-note">
              <strong>
                {tr(
                  language,
                  'Compte de paiement à configurer',
                  'Payment account to set up',
                )}
              </strong>
              <p>
                {tr(
                  language,
                  'Les virements automatiques ne sont pas encore activés. L’équipe ColiGo vous contactera pour recueillir vos coordonnées bancaires et traiter le versement.',
                  'Automatic transfers are not enabled yet. The ColiGo team will contact you to collect your bank details and process the payout.',
                )}
              </p>
            </div>

            {payouts.length === 0 ? (
              <p className="wallet-payouts-empty">
                {tr(
                  language,
                  'Aucun versement pour le moment. Un versement est créé lorsque la livraison est confirmée ou qu’un litige est tranché en votre faveur.',
                  'No payout yet. A payout is created once delivery is confirmed or a dispute is settled in your favour.',
                )}
              </p>
            ) : (
              <ul className="wallet-payouts-list">
                {payouts.map((payout) => (
                  <li key={payout.id}>
                    <div>
                      <span className={getPayoutBadgeClass(payout.status)}>
                        {getPayoutStatusLabel(payout.status, language)}
                      </span>
                      <em>{shortenBookingId(payout.bookingId)}</em>
                    </div>

                    <strong>
                      {formatMoney(
                        Number(payout.amountUsd ?? 0),
                        currency,
                        language,
                      )}
                    </strong>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="wallet-info-card">
            <span className="wallet-info-eyebrow">
              {tr(language, 'PAIEMENTS & RETRAITS', 'PAYMENTS & PAYOUTS')}
            </span>
            <h2>{tr(language, 'Comment fonctionnent vos gains', 'How your earnings work')}</h2>
            <ul className="wallet-info-list">
              <li>{tr(language, 'Votre part correspond au transport payé par l’expéditeur, moins la commission ColiGo de 15 %. Les frais fixes de 4,99 USD reviennent à ColiGo.', 'Your share is the transport paid by the sender, minus the 15% ColiGo commission. The 4.99 USD fixed fee goes to ColiGo.')}</li>
              <li>{tr(language, 'Un montant libérable est validé mais pas encore versé : l’équipe ColiGo traite le versement manuellement.', 'A releasable amount is approved but not transferred yet: the ColiGo team processes the payout manually.')}</li>
              <li>{tr(language, 'Les versements automatisés et les retraits ne sont pas encore disponibles dans cette version.', 'Automated payouts and withdrawals are not available in this version yet.')}</li>
            </ul>

            {user && user.isKycVerified === false ? (
              <div className="wallet-kyc-note">
                <p>
                  {tr(
                    language,
                    'Vérifiez votre identité pour recevoir vos gains dès l’activation des paiements.',
                    'Verify your identity to receive your earnings once payouts are enabled.',
                  )}
                </p>
                <Link href="/kyc" className="btn secondary">
                  {tr(language, 'Vérifier mon identité', 'Verify my identity')}
                </Link>
              </div>
            ) : null}
          </section>

          <section className="wallet-transactions-section">
            <div className="wallet-toolbar">
              <div>
                <h2>{tr(language, 'Historique des gains', 'Earnings history')}</h2>
                <p>
                  {tr(
                    language,
                    'Les transactions liées à vos trajets et réservations apparaissent ici.',
                    'Transactions linked to your trips and bookings appear here.',
                  )}
                </p>
              </div>

              <Link href="/bookings" className="btn secondary">
                {tr(language, 'Voir mes réservations', 'View my bookings')}
              </Link>
            </div>

            {loading ? (
              <div className="wallet-skeleton-list" aria-hidden="true">
                <div className="wallet-skeleton-card" />
                <div className="wallet-skeleton-card" />
                <div className="wallet-skeleton-card" />
              </div>
            ) : null}

            {error ? <p className="form-error">{error}</p> : null}

            {!loading && !error && transactions.length === 0 ? (
              <div className="empty-state-card">
                <h2>{tr(language, 'Aucun gain pour le moment.', 'No earnings yet.')}</h2>
                <p>
                  {tr(
                    language,
                    'Les gains apparaîtront ici lorsqu’un expéditeur paiera une réservation liée à vos trajets.',
                    'Earnings will appear here when a sender pays for a booking linked to your trips.',
                  )}
                </p>

                <Link href="/trips/new" className="btn primary">
                  {tr(language, 'Publier un trajet', 'Publish a trip')}
                </Link>
              </div>
            ) : null}

            {!loading && transactions.length > 0 ? (
              <div className="wallet-transaction-list">
                {transactions.map((transaction) => (
                  <article className="wallet-transaction-card" key={transaction.id}>
                    <div className="wallet-transaction-header">
                      <div>
                        <span className={getWalletBadgeClass(transaction.status)}>
                          {getPaymentStatusLabel(transaction.status, language)}
                        </span>

                        <h2>
                          {formatMoney(
                            transaction.travelerPayoutUsd ?? 0,
                            transaction.currency ?? currency,
                            language,
                          )}
                        </h2>

                        <p title={transaction.bookingId ?? undefined}>
                          {tr(language, 'Réservation', 'Booking')} {shortenBookingId(transaction.bookingId)}
                        </p>
                      </div>

                      <div className="wallet-transaction-date">
                        <span>{tr(language, 'Date', 'Date')}</span>
                        <strong>{formatDateTime(transaction.createdAt, language)}</strong>
                      </div>
                    </div>

                    <div className="wallet-transaction-grid">
                      <div>
                        <span>{tr(language, 'Montant payé', 'Paid amount')}</span>
                        <strong>
                          {formatMoney(
                            transaction.amountUsd,
                            transaction.currency ?? currency,
                            language,
                          )}
                        </strong>
                      </div>

                      <div>
                        <span>{tr(language, 'Gain voyageur', 'Traveler earnings')}</span>
                        <strong>
                          {formatMoney(
                            transaction.travelerPayoutUsd,
                            transaction.currency ?? currency,
                            language,
                          )}
                        </strong>
                      </div>

                      <div>
                        <span>{tr(language, 'Frais plateforme', 'Platform fee')}</span>
                        <strong>
                          {formatMoney(
                            transaction.platformFeeUsd,
                            transaction.currency ?? currency,
                            language,
                          )}
                        </strong>
                      </div>

                      <div>
                        <span>{tr(language, 'Commission', 'Commission')}</span>
                        <strong>
                          {formatMoney(
                            transaction.platformCommissionUsd,
                            transaction.currency ?? currency,
                            language,
                          )}
                        </strong>
                      </div>
                    </div>

                    <div className="wallet-transaction-actions">
                      <Link href="/bookings" className="btn ghost">
                        {tr(language, 'Voir la réservation', 'View the booking')}
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            ) : null}
          </section>
        </>
      )}
    </main>
  );
}
