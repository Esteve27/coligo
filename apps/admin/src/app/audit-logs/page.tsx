'use client';

import { useEffect, useMemo, useState } from 'react';
import { AdminLayout } from '../../components/AdminLayout';
import {
  fetchAdminJson,
  formatDate,
  getSavedToken,
} from '../../lib/api';

type Person = {
  id?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  role?: string;
};

type AuditLogItem = {
  id: string;
  actorId?: string;
  targetUserId?: string;
  action?: string;
  targetType?: string;
  targetId?: string;
  title?: string;
  description?: string;
  reason?: string;
  adminNote?: string;
  metadata?: Record<string, unknown>;
  createdAt?: string;
  actor?: Person;
  targetUser?: Person;
};

function getPersonName(person?: Person) {
  const fullName = `${person?.firstName ?? ''} ${person?.lastName ?? ''}`.trim();

  return fullName || person?.email || 'Système';
}

function getActionLabel(action?: string) {
  const labels: Record<string, string> = {
    user_moderated: 'Compte modéré',
    user_reactivated: 'Compte réactivé',
    message_reported: 'Message signalé',
    message_hidden: 'Message masqué',
    message_report_resolved: 'Signalement résolu',
    dispute_under_review: 'Litige en analyse',
    dispute_resolved: 'Litige résolu',
    payment_refunded: 'Paiement remboursé',
    payment_partially_refunded: 'Remboursement partiel',
    payment_released: 'Paiement libéré',
  };

  return labels[action ?? ''] ?? action ?? 'Action';
}

function getActionClass(action?: string) {
  if (action?.includes('banned') || action?.includes('hidden')) {
    return 'audit-action-badge danger';
  }

  if (action?.includes('refunded') || action?.includes('resolved')) {
    return 'audit-action-badge success';
  }

  if (action?.includes('reported') || action?.includes('moderated')) {
    return 'audit-action-badge warning';
  }

  return 'audit-action-badge neutral';
}

function formatMetadata(metadata?: Record<string, unknown>) {
  if (!metadata || Object.keys(metadata).length === 0) {
    return 'Aucune métadonnée.';
  }

  return JSON.stringify(metadata, null, 2);
}

export default function AuditLogsPage() {
  const [token, setToken] = useState('');
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [search, setSearch] = useState('');
  const [targetFilter, setTargetFilter] = useState('all');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const filteredLogs = useMemo(() => {
    const query = search.trim().toLowerCase();

    return logs.filter((log) => {
      const matchesTarget =
        targetFilter === 'all' || log.targetType === targetFilter;

      const searchable = [
        log.title,
        log.description,
        log.reason,
        log.adminNote,
        log.action,
        log.targetType,
        log.targetId,
        log.actor?.email,
        log.actor?.firstName,
        log.actor?.lastName,
        log.targetUser?.email,
        log.targetUser?.firstName,
        log.targetUser?.lastName,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      const matchesSearch = !query || searchable.includes(query);

      return matchesTarget && matchesSearch;
    });
  }, [logs, search, targetFilter]);

  const stats = useMemo(() => {
    return {
      total: logs.length,
      users: logs.filter((log) => log.targetType === 'user').length,
      messages: logs.filter((log) => log.targetType === 'message').length,
      disputes: logs.filter((log) => log.targetType === 'dispute').length,
      payments: logs.filter((log) => log.targetType === 'payment').length,
    };
  }, [logs]);

  useEffect(() => {
    const savedToken = getSavedToken();

    setToken(savedToken);

    if (savedToken) {
      loadAuditLogs(savedToken);
    }
  }, []);

  async function loadAuditLogs(tokenOverride?: string) {
    const currentToken = tokenOverride ?? token;

    if (!currentToken.trim()) {
      setError('Token admin manquant.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const data = await fetchAdminJson<AuditLogItem[]>(
        '/audit-logs',
        currentToken,
      );

      setLogs(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de charger le journal d’audit.',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AdminLayout
      title="Journal d’audit"
      subtitle="Historique des actions sensibles : comptes, messages, litiges, paiements et modération."
      requireAuth={false}
    >
      <section className="grid audit-stats-grid">
        <article className="card stat-card">
          <p className="stat-label">Total</p>
          <strong className="stat-value">{stats.total}</strong>
          <span className="stat-helper">Actions enregistrées</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Comptes</p>
          <strong className="stat-value">{stats.users}</strong>
          <span className="stat-helper">Modération utilisateur</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Messages</p>
          <strong className="stat-value">{stats.messages}</strong>
          <span className="stat-helper">Signalements / masquages</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Litiges</p>
          <strong className="stat-value">{stats.disputes}</strong>
          <span className="stat-helper">Décisions admin</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Paiements</p>
          <strong className="stat-value">{stats.payments}</strong>
          <span className="stat-helper">Remboursements / libérations</span>
        </article>
      </section>

      <section className="card table-card">
        <div className="table-toolbar">
          <div>
            <h2>Actions sensibles</h2>
            <p>
              Chaque action importante est conservée pour traçabilité et future
              validation IA.
            </p>
          </div>

          <button
            type="button"
            className="btn secondary"
            disabled={loading}
            onClick={() => loadAuditLogs()}
          >
            {loading ? 'Chargement...' : 'Rafraîchir'}
          </button>
        </div>

        <div className="audit-filters">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Rechercher une action, un e-mail, un ID, une raison..."
          />

          <select
            value={targetFilter}
            onChange={(event) => setTargetFilter(event.target.value)}
          >
            <option value="all">Toutes les cibles</option>
            <option value="user">Comptes</option>
            <option value="message">Messages</option>
            <option value="dispute">Litiges</option>
            <option value="payment">Paiements</option>
            <option value="booking">Réservations</option>
          </select>
        </div>

        {error ? <p className="error">{error}</p> : null}

        {loading ? (
          <p className="table-message">Chargement du journal...</p>
        ) : null}

        {!loading && filteredLogs.length === 0 ? (
          <p className="table-message">Aucune action trouvée.</p>
        ) : null}

        {!loading && filteredLogs.length > 0 ? (
          <div className="audit-log-list">
            {filteredLogs.map((log) => (
              <article className="audit-log-card" key={log.id}>
                <div className="audit-log-header">
                  <div>
                    <span className={getActionClass(log.action)}>
                      {getActionLabel(log.action)}
                    </span>

                    <h3>{log.title ?? getActionLabel(log.action)}</h3>

                    <p>{log.description ?? 'Aucune description.'}</p>
                  </div>

                  <div className="audit-log-date">
                    <span>Date</span>
                    <strong>{formatDate(log.createdAt)}</strong>
                  </div>
                </div>

                <div className="audit-log-grid">
                  <div>
                    <span>Acteur</span>
                    <strong>{getPersonName(log.actor)}</strong>
                  </div>

                  <div>
                    <span>Cible</span>
                    <strong>{log.targetType ?? '—'}</strong>
                  </div>

                  <div>
                    <span>ID cible</span>
                    <strong>{log.targetId ?? '—'}</strong>
                  </div>

                  <div>
                    <span>Utilisateur cible</span>
                    <strong>{getPersonName(log.targetUser)}</strong>
                  </div>
                </div>

                {(log.reason || log.adminNote) ? (
                  <div className="audit-log-notes">
                    {log.reason ? (
                      <div>
                        <span>Raison</span>
                        <p>{log.reason}</p>
                      </div>
                    ) : null}

                    {log.adminNote ? (
                      <div>
                        <span>Note admin</span>
                        <p>{log.adminNote}</p>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                <details className="audit-log-metadata">
                  <summary>Métadonnées techniques</summary>
                  <pre>{formatMetadata(log.metadata)}</pre>
                </details>
              </article>
            ))}
          </div>
        ) : null}
      </section>
    </AdminLayout>
  );
}