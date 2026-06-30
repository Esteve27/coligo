'use client';

import { useEffect, useMemo, useState } from 'react';
import { AdminLayout } from '../components/AdminLayout';
import {
  clearSavedToken,
  fetchAdminJson,
  formatDate,
  formatMoney,
  getSavedToken,
  saveToken,
} from '../lib/api';

type AdminStats = {
  users: {
    total: number;
    senders: number;
    travelers: number;
    admins: number;
  };
  bookings: {
    total: number;
    pending: number;
    accepted: number;
    delivered: number;
    disputed: number;
    paid: number;
  };
  payments: {
    total: number;
    paid: number;
  };
  payouts: {
    total: number;
    paid: number;
  };
  disputes: {
    open: number;
    resolved: number;
  };
  kyc: {
    pending: number;
    approved: number;
    rejected: number;
  };
  reviews: {
    total: number;
  };
};

type AdminRevenue = {
  currency: string;
  totalGrossRevenueUsd: number;
  totalPlatformFeesUsd: number;
  totalTravelerReversementsPaidUsd: number;
  totalTravelerReversementsPayableUsd: number;
  estimatedNetPlatformRevenueUsd: number;
};

type ActivityItem = {
  id?: string;
  status?: string;
  paymentStatus?: string;
  createdAt?: string;
  amountUsd?: number | string;
  priceUsd?: number | string;
  reason?: string;
  rating?: number;
  type?: string;
  userId?: string;
  [key: string]: unknown;
};

type AdminActivity = {
  latestRéservations: ActivityItem[];
  latestPaiements: ActivityItem[];
  latestReversements: ActivityItem[];
  latestDisputes: ActivityItem[];
  latestKyc: ActivityItem[];
  latestAvis: ActivityItem[];
};

function StatCard({
  label,
  value,
  helper,
}: {
  label: string;
  value: string | number;
  helper?: string;
}) {
  return (
    <article className="card stat-card">
      <p className="stat-label">{label}</p>
      <strong className="stat-value">{value}</strong>
      {helper ? <span className="stat-helper">{helper}</span> : null}
    </article>
  );
}


function getActivityItems(activity: AdminActivity | Record<string, unknown> | null, keys: string[]): ActivityItem[] {
  if (!activity || typeof activity !== 'object') {
    return [];
  }

  for (const key of keys) {
    const value = (activity as Record<string, unknown>)[key];

    if (Array.isArray(value)) {
      return value as ActivityItem[];
    }
  }

  return [];
}

function ActivityList({
  title,
  items,
  type,
}: {
  title: string;
  items?: ActivityItem[];
  type: 'booking' | 'payment' | 'payout' | 'dispute' | 'kyc' | 'review';
}) {
  const safeItems = Array.isArray(items) ? items : [];

  return (
    <section className="card activity-card">
      <div className="section-header">
        <h2>{title}</h2>
        <span>{safeItems.length}</span>
      </div>

      <div className="activity-list">
        {safeItems.length === 0 ? (
          <p className="empty">Aucune donnée récente.</p>
        ) : (
          safeItems.slice(0, 5).map((item, index) => (
            <div className="activity-item" key={item.id ?? `${title}-${index}`}>
              <div>
                <strong>
                  {item.status ?? item.type ?? item.reason ?? 'Élément récent'}
                </strong>
                <p>
                  {type === 'booking' && `Réservation ${item.id ?? '—'}`}
                  {type === 'payment' && `Paiement ${formatMoney(item.amountUsd)}`}
                  {type === 'payout' && `Reversement ${formatMoney(item.amountUsd)}`}
                  {type === 'dispute' && `Litige ${item.reason ?? '—'}`}
                  {type === 'kyc' && `KYC utilisateur ${item.userId ?? '—'}`}
                  {type === 'review' && `Avis ${item.rating ?? '—'}/5`}
                </p>
              </div>
              <span>{formatDate(item.createdAt)}</span>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

export default function AdminDashboard() {
  const [token, setToken] = useState('');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [revenue, setRevenue] = useState<AdminRevenue | null>(null);
  const [activity, setActivity] = useState<AdminActivity | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    const savedToken = getSavedToken();

    setToken(savedToken);
    setIsAuthenticated(Boolean(savedToken));
  }, []);

  const hasData = useMemo(() => {
    return Boolean(stats && revenue && activity);
  }, [stats, revenue, activity]);

  async function loadDashboard() {
    setError('');
    setLoading(true);

    try {
      if (!token.trim()) {
        throw new Error('Colle le token admin avant de charger le dashboard.');
      }

      saveToken(token);
      setIsAuthenticated(true);

      const [statsResult, revenueResult, activityResult] = await Promise.all([
        fetchAdminJson<AdminStats>('/admin/stats', token),
        fetchAdminJson<AdminRevenue>('/admin/revenue', token),
        fetchAdminJson<AdminActivity>('/admin/activity', token),
      ]);

      setStats(statsResult);
      setRevenue(revenueResult);
      setActivity(activityResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inconnue.');
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    clearSavedToken();
    setToken('');
    setIsAuthenticated(false);
    setStats(null);
    setRevenue(null);
    setActivity(null);
    setError('');
  }

  return (
    <AdminLayout
      title="Tableau de bord des opérations"
      subtitle="Pilotage global : utilisateurs, réservations, paiements, reversements, KYC, litiges, avis et revenus."
      requireAuth={false}
    >
      <section className="card auth-card">
        <div>
          <h2>{isAuthenticated ? 'Session administrateur active' : 'Connexion administrateur'}</h2>
          <p>
            {isAuthenticated
              ? 'Le token administrateur est enregistré localement et masqué pour limiter l’exposition.'
              : 'Colle ici le token JWT administrateur généré par le backend.'}
          </p>
        </div>

        {isAuthenticated ? (
          <div className="session-box">
            <strong>Connecté</strong>
            <span>Token masqué par sécurité</span>
          </div>
        ) : (
          <textarea
            value={token}
            onChange={(event) => setToken(event.target.value)}
            placeholder="Colle le token administrateur ici, avec ou sans Bearer..."
          />
        )}

        <div className="actions">
          <button className="btn primary" onClick={loadDashboard} disabled={loading}>
            {loading ? 'Chargement...' : 'Charger le tableau de bord'}
          </button>

          <button className="btn secondary" onClick={reset}>
            Réinitialiser
          </button>
        </div>

        {error ? <p className="error">{error}</p> : null}
      </section>

      {hasData && stats && revenue && activity ? (
        <>
          <section className="grid stats-grid">
            <StatCard
              label="Utilisateurs"
              value={stats.users.total}
              helper={`${stats.users.senders} expéditeurs · ${stats.users.travelers} voyageurs · ${stats.users.admins} admins`}
            />

            <StatCard
              label="Réservations"
              value={stats.bookings.total}
              helper={`${stats.bookings.delivered} livrées · ${stats.bookings.pending} en attente`}
            />

            <StatCard
              label="Paiements"
              value={`${stats.payments.paid}/${stats.payments.total}`}
              helper="Paiements confirmés"
            />

            <StatCard
              label="Reversements"
              value={`${stats.payouts.paid}/${stats.payouts.total}`}
              helper="Reversements voyageurs payés"
            />

            <StatCard
              label="KYC"
              value={stats.kyc.pending}
              helper={`${stats.kyc.approved} approuvés · ${stats.kyc.rejected} rejetés`}
            />

            <StatCard
              label="Litiges ouverts"
              value={stats.disputes.open}
              helper={`${stats.disputes.resolved} résolus`}
            />

            <StatCard
              label="Avis"
              value={stats.reviews.total}
              helper="Avis utilisateurs"
            />

            <StatCard
              label="Revenus plateforme"
              value={formatMoney(revenue.totalPlatformFeesUsd)}
              helper="Frais plateforme encaissés"
            />
          </section>

          <section className="revenue-panel card">
            <div>
              <p>Revenus bruts</p>
              <strong>{formatMoney(revenue.totalGrossRevenueUsd)}</strong>
            </div>
            <div>
              <p>Frais plateforme</p>
              <strong>{formatMoney(revenue.totalPlatformFeesUsd)}</strong>
            </div>
            <div>
              <p>Reversements payés</p>
              <strong>{formatMoney(revenue.totalTravelerReversementsPaidUsd)}</strong>
            </div>
            <div>
              <p>Reversements à payer</p>
              <strong>{formatMoney(revenue.totalTravelerReversementsPayableUsd)}</strong>
            </div>
          </section>

          <section className="activity-grid">
            <ActivityList title="Réservations récentes" items={getActivityItems(activity, ['latestRéservations', 'latestReservations', 'latestBookings', 'bookings', 'reservations'])} type="booking" />
            <ActivityList title="Paiements récents" items={getActivityItems(activity, ['latestPaiements', 'latestPayments', 'payments'])} type="payment" />
            <ActivityList title="Reversements récents" items={getActivityItems(activity, ['latestReversements', 'latestPayouts', 'payouts', 'reversements'])} type="payout" />
            <ActivityList title="Litiges récents" items={getActivityItems(activity, ['latestDisputes', 'disputes'])} type="dispute" />
            <ActivityList title="KYC récents" items={getActivityItems(activity, ['latestKyc', 'kyc'])} type="kyc" />
            <ActivityList title="Avis récents" items={getActivityItems(activity, ['latestAvis', 'latestReviews', 'reviews'])} type="review" />
          </section>
        </>
      ) : (
        <section className="empty-dashboard">
          <h2>Tableau de bord prêt à charger</h2>
          <p>Colle ton token administrateur puis clique sur “Charger le tableau de bord”.</p>
        </section>
      )}
    </AdminLayout>
  );
}