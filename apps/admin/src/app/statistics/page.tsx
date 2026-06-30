'use client';

import { useEffect, useState } from 'react';
import { AdminLayout } from '../../components/AdminLayout';
import { fetchAdminJson, formatMoney, getSavedToken } from '../../lib/api';

type AdminStats = {
  users?: { total?: number; senders?: number; voyageurs?: number; admins?: number };
  bookings?: { total?: number; pending?: number; accepted?: number; delivered?: number; disputed?: number; paid?: number };
  payments?: { total?: number; paid?: number };
  payouts?: { total?: number; paid?: number };
  disputes?: { open?: number; resolved?: number };
  kyc?: { pending?: number; approved?: number; rejected?: number };
  reviews?: { total?: number };
};

type AdminRevenue = {
  totalGrossRevenueUsd?: number;
  totalPlatformFeesUsd?: number;
  totalTravelerPayoutsPaidUsd?: number;
  totalTravelerPayoutsPayableUsd?: number;
  estimatedNetPlatformRevenueUsd?: number;
};

export default function AdminStatisticsPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [revenue, setRevenue] = useState<AdminRevenue | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadStatistics() {
    setLoading(true);
    setError('');

    try {
      const token = getSavedToken();

      if (!token) {
        throw new Error('Token administrateur introuvable. Retournez au tableau de bord et reconnectez-vous.');
      }

      const [statsData, revenueData] = await Promise.all([
        fetchAdminJson<AdminStats>('/admin/stats', token),
        fetchAdminJson<AdminRevenue>('/admin/revenue', token),
      ]);

      setStats(statsData);
      setRevenue(revenueData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de charger les statistiques.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadStatistics();
  }, []);

  return (
    <AdminLayout
      title="Statistiques"
      subtitle="Indicateurs consolidés : utilisateurs, réservations, paiements, KYC et litiges."
    >
      <section className="card table-card">
        <div className="table-toolbar">
          <div>
            <h2>Vue financière</h2>
            <p>Synthèse des montants suivis par ColiGo.</p>
          </div>
          <button type="button" className="btn secondary" onClick={loadStatistics} disabled={loading}>
            {loading ? 'Chargement...' : 'Rafraîchir'}
          </button>
        </div>

        {error ? <p className="error">{error}</p> : null}

        <div className="grid resource-stats-grid">
          <article className="card stat-card">
            <p className="stat-label">Revenu brut</p>
            <strong className="stat-value">{formatMoney(revenue?.totalGrossRevenueUsd ?? 0)}</strong>
            <span className="stat-helper">Paiements expéditeurs confirmés</span>
          </article>
          <article className="card stat-card">
            <p className="stat-label">Frais plateforme</p>
            <strong className="stat-value">{formatMoney(revenue?.totalPlatformFeesUsd ?? 0)}</strong>
            <span className="stat-helper">Commission ColiGo estimée</span>
          </article>
          <article className="card stat-card">
            <p className="stat-label">Reversements payés</p>
            <strong className="stat-value">{formatMoney(revenue?.totalTravelerPayoutsPaidUsd ?? 0)}</strong>
            <span className="stat-helper">Voyageurs déjà payés</span>
          </article>
          <article className="card stat-card">
            <p className="stat-label">Reversements à payer</p>
            <strong className="stat-value">{formatMoney(revenue?.totalTravelerPayoutsPayableUsd ?? 0)}</strong>
            <span className="stat-helper">À traiter côté admin</span>
          </article>
        </div>
      </section>

      <section className="grid resource-stats-grid">
        <article className="card stat-card">
          <p className="stat-label">Utilisateurs</p>
          <strong className="stat-value">{stats?.users?.total ?? 0}</strong>
          <span className="stat-helper">{stats?.users?.senders ?? 0} expéditeurs · {stats?.users?.voyageurs ?? 0} voyageurs</span>
        </article>
        <article className="card stat-card">
          <p className="stat-label">Réservations</p>
          <strong className="stat-value">{stats?.bookings?.total ?? 0}</strong>
          <span className="stat-helper">{stats?.bookings?.delivered ?? 0} livrées · {stats?.bookings?.disputed ?? 0} disputes</span>
        </article>
        <article className="card stat-card">
          <p className="stat-label">KYC en attente</p>
          <strong className="stat-value">{stats?.kyc?.pending ?? 0}</strong>
          <span className="stat-helper">{stats?.kyc?.approved ?? 0} approuvés · {stats?.kyc?.rejected ?? 0} rejetés</span>
        </article>
        <article className="card stat-card">
          <p className="stat-label">Litiges ouverts</p>
          <strong className="stat-value">{stats?.disputes?.open ?? 0}</strong>
          <span className="stat-helper">{stats?.disputes?.resolved ?? 0} résolus</span>
        </article>
      </section>
    </AdminLayout>
  );
}
