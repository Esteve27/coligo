'use client';

import { useEffect, useMemo, useState } from 'react';
import { AdminLayout } from '../../components/AdminLayout';
import { fetchAdminJson, formatDate, getSavedToken } from '../../lib/api';

type EmailStatus = 'pending' | 'sent' | 'failed' | 'skipped' | string;

type EmailLog = {
  id: string;
  type: string;
  status: EmailStatus;
  to: string;
  toUserId?: string;
  from?: string;
  subject: string;
  text: string;
  html?: string;
  provider?: string;
  providerMessageId?: string;
  error?: string;
  metadata?: Record<string, unknown>;
  sentAt?: string;
  createdAt: string;
  updatedAt: string;
};

type EmailStats = {
  total: number;
  sent: number;
  failed: number;
  pending: number;
  skipped: number;
};

const emptyStats: EmailStats = {
  total: 0,
  sent: 0,
  failed: 0,
  pending: 0,
  skipped: 0,
};

function getStatusLabel(status: EmailStatus) {
  const labels: Record<string, string> = {
    pending: 'En attente',
    sent: 'Envoyé',
    failed: 'Échec',
    skipped: 'Ignoré',
  };

  return labels[status] ?? status;
}

function getStatusClass(status: EmailStatus) {
  if (status === 'sent') return 'email-status sent';
  if (status === 'failed') return 'email-status failed';
  if (status === 'pending') return 'email-status pending';

  return 'email-status skipped';
}

function getTypeLabel(type: string) {
  const labels: Record<string, string> = {
    support_ticket_created: 'Ticket support créé',
    support_ticket_replied: 'Réponse support envoyée',
    support_ticket_status_updated: 'Statut du ticket modifié',
    booking_created: 'Réservation créée',
    booking_accepted: 'Réservation acceptée',
    booking_paid: 'Réservation payée',
    booking_delivered: 'Réservation livrée',
    booking_cancelled: 'Réservation annulée',
    payment_confirmed: 'Paiement confirmé',
    payment_refunded: 'Paiement remboursé',
    payment_released: 'Paiement libéré',
    dispute_opened: 'Litige ouvert',
    dispute_resolved: 'Litige résolu',
    account_restricted: 'Compte restreint',
    account_suspended: 'Compte suspendu',
    account_reactivated: 'Compte réactivé',
    system: 'Système',
  };

  return labels[type] ?? type;
}

function getSafeDate(value?: string) {
  return value ? formatDate(value) : '—';
}

function getPreview(value?: string, max = 180) {
  const cleanValue = (value ?? '').replace(/\s+/g, ' ').trim();

  if (!cleanValue) return 'Aucun contenu texte disponible.';
  if (cleanValue.length <= max) return cleanValue;

  return `${cleanValue.slice(0, max)}...`;
}

function normalizeStats(value: Partial<EmailStats> | null | undefined): EmailStats {
  return {
    total: Number(value?.total ?? 0),
    sent: Number(value?.sent ?? 0),
    failed: Number(value?.failed ?? 0),
    pending: Number(value?.pending ?? 0),
    skipped: Number(value?.skipped ?? 0),
  };
}

export default function EmailsPage() {
  const [emails, setEmails] = useState<EmailLog[]>([]);
  const [stats, setStats] = useState<EmailStats>(emptyStats);
  const [selectedEmail, setSelectedEmail] = useState<EmailLog | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | EmailStatus>('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const filteredEmails = useMemo(() => {
    const query = search.trim().toLowerCase();

    return emails.filter((email) => {
      const matchesStatus =
        statusFilter === 'all' || email.status === statusFilter;

      const matchesType = typeFilter === 'all' || email.type === typeFilter;

      const searchable = [
        email.id,
        email.type,
        email.status,
        email.to,
        email.from,
        email.subject,
        email.text,
        email.provider,
        email.providerMessageId,
        email.error,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      const matchesSearch = !query || searchable.includes(query);

      return matchesStatus && matchesType && matchesSearch;
    });
  }, [emails, search, statusFilter, typeFilter]);

  const availableTypes = useMemo(() => {
    return Array.from(new Set(emails.map((email) => email.type).filter(Boolean))).sort();
  }, [emails]);

  useEffect(() => {
    void loadEmails();
  }, []);

  useEffect(() => {
    if (!selectedEmail && filteredEmails.length > 0) {
      setSelectedEmail(filteredEmails[0]);
      return;
    }

    if (
      selectedEmail &&
      !filteredEmails.some((email) => email.id === selectedEmail.id)
    ) {
      setSelectedEmail(filteredEmails[0] ?? null);
    }
  }, [filteredEmails, selectedEmail]);

  async function loadEmails() {
    const token = getSavedToken();

    if (!token) {
      setError('Token administrateur manquant. Connectez-vous au dashboard admin puis rechargez cette page.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const [statsResponse, emailsResponse] = await Promise.all([
        fetchAdminJson<Partial<EmailStats>>('/emails/admin/stats', token),
        fetchAdminJson<EmailLog[]>('/emails/admin/logs', token),
      ]);

      const nextEmails = Array.isArray(emailsResponse) ? emailsResponse : [];

      setStats(normalizeStats(statsResponse));
      setEmails(nextEmails);

      setSelectedEmail((current) => {
        if (!current) return nextEmails[0] ?? null;

        return (
          nextEmails.find((email) => email.id === current.id) ??
          nextEmails[0] ??
          null
        );
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de charger le journal des e-mails.',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AdminLayout
      title="Journal des e-mails"
      subtitle="Consultez les e-mails générés automatiquement par ColiTrip, leurs statuts et leurs métadonnées techniques."
    >
      <section className="emails-kpi-grid">
        <article className="emails-kpi-card primary">
          <span>Total</span>
          <strong>{stats.total}</strong>
          <small>E-mails générés</small>
        </article>

        <article className="emails-kpi-card">
          <span>Envoyés</span>
          <strong>{stats.sent}</strong>
          <small>Statut confirmé</small>
        </article>

        <article className="emails-kpi-card">
          <span>En attente</span>
          <strong>{stats.pending}</strong>
          <small>À traiter</small>
        </article>

        <article className="emails-kpi-card">
          <span>Échecs</span>
          <strong>{stats.failed}</strong>
          <small>Erreur fournisseur</small>
        </article>

        <article className="emails-kpi-card">
          <span>Ignorés</span>
          <strong>{stats.skipped}</strong>
          <small>Aucun envoi réel (mode console)</small>
        </article>
      </section>

      <section className="emails-workspace-card">
        <header className="emails-workspace-header">
          <div>
            <span>Traçabilité opérationnelle</span>
            <h2>Journal opérationnel des e-mails</h2>
            <p>
              Recherchez, filtrez et consultez les notifications générées par la plateforme. Chaque e-mail est présenté avec son statut, son destinataire, son type, son contenu et ses métadonnées essentielles.
            </p>
          </div>

          <button className="emails-refresh-button" type="button" onClick={loadEmails} disabled={loading}>
            {loading ? 'Actualisation...' : 'Rafraîchir'}
          </button>
        </header>

        <div className="emails-toolbar">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Rechercher par destinataire, sujet, type, ID ou erreur..."
          />

          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value as 'all' | EmailStatus)
            }
          >
            <option value="all">Tous les statuts</option>
            <option value="sent">Envoyés</option>
            <option value="pending">En attente</option>
            <option value="failed">Échecs</option>
            <option value="skipped">Ignorés</option>
          </select>

          <select
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
          >
            <option value="all">Tous les types</option>
            {availableTypes.map((type) => (
              <option key={type} value={type}>
                {getTypeLabel(type)}
              </option>
            ))}
          </select>
        </div>

        {error ? <p className="emails-error">{error}</p> : null}

        <div className="emails-workspace-grid">
          <section className="emails-list-panel">
            <div className="emails-list-heading">
              <div>
                <h3>Liste des e-mails</h3>
                <p>{filteredEmails.length} e-mail(s) affiché(s)</p>
              </div>
            </div>

            <div className="emails-list">
              {loading ? (
                <p className="emails-empty-text">Chargement des e-mails...</p>
              ) : null}

              {!loading && filteredEmails.length === 0 ? (
                <p className="emails-empty-text">Aucun e-mail ne correspond aux filtres.</p>
              ) : null}

              {!loading &&
                filteredEmails.map((email) => (
                  <button
                    key={email.id}
                    type="button"
                    className={
                      selectedEmail?.id === email.id
                        ? 'email-item-premium active'
                        : 'email-item-premium'
                    }
                    onClick={() => setSelectedEmail(email)}
                  >
                    <div className="email-item-topline">
                      <span className={getStatusClass(email.status)}>
                        {getStatusLabel(email.status)}
                      </span>

                      <span className="email-type">{getTypeLabel(email.type)}</span>
                    </div>

                    <strong>{email.subject || 'E-mail sans sujet'}</strong>
                    <p>{email.to || 'Destinataire non renseigné'}</p>

                    <small>{getSafeDate(email.createdAt)}</small>
                  </button>
                ))}
            </div>
          </section>

          <section className="emails-detail-panel">
            {selectedEmail ? (
              <article className="emails-detail-content">
                <header className="emails-detail-header">
                  <div>
                    <div className="email-item-topline">
                      <span className={getStatusClass(selectedEmail.status)}>
                        {getStatusLabel(selectedEmail.status)}
                      </span>
                      <span className="email-type">{getTypeLabel(selectedEmail.type)}</span>
                    </div>

                    <h3>{selectedEmail.subject || 'E-mail sans sujet'}</h3>
                    <p>{getPreview(selectedEmail.text, 220)}</p>
                  </div>
                </header>

                <div className="emails-overview-box">
                  <div>
                    <span>Destinataire</span>
                    <strong>{selectedEmail.to || 'Non renseigné'}</strong>
                  </div>

                  <div>
                    <span>Statut</span>
                    <strong>{getStatusLabel(selectedEmail.status)}</strong>
                  </div>

                  <div>
                    <span>Type</span>
                    <strong>{getTypeLabel(selectedEmail.type)}</strong>
                  </div>

                  <div>
                    <span>Créé le</span>
                    <strong>{getSafeDate(selectedEmail.createdAt)}</strong>
                  </div>
                </div>

                <div className="emails-meta-grid compact">
                  <article>
                    <span>Expéditeur</span>
                    <strong>{selectedEmail.from || 'Non renseigné'}</strong>
                  </article>

                  <article>
                    <span>Fournisseur</span>
                    <strong>{selectedEmail.provider || 'Non renseigné'}</strong>
                  </article>

                  <article>
                    <span>Envoyé le</span>
                    <strong>{getSafeDate(selectedEmail.sentAt)}</strong>
                  </article>

                  <article>
                    <span>Message fournisseur</span>
                    <strong>{selectedEmail.providerMessageId || 'Non renseigné'}</strong>
                  </article>
                </div>

                {selectedEmail.error ? (
                  <div className="emails-error-box">
                    <span>Erreur détectée</span>
                    <p>{selectedEmail.error}</p>
                  </div>
                ) : null}

                <div className="emails-content-box">
                  <span>Contenu texte</span>
                  <pre>{selectedEmail.text || 'Aucun contenu texte disponible.'}</pre>
                </div>

                <details className="emails-technical-box">
                  <summary>Métadonnées techniques</summary>
                  <pre>
                    {JSON.stringify(
                      {
                        id: selectedEmail.id,
                        toUserId: selectedEmail.toUserId,
                        providerMessageId: selectedEmail.providerMessageId,
                        metadata: selectedEmail.metadata,
                      },
                      null,
                      2,
                    )}
                  </pre>
                </details>
              </article>
            ) : (
              <div className="emails-empty-detail">
                <span>E-mails ColiTrip</span>
                <h3>Sélectionnez un e-mail</h3>
                <p>
                  Choisissez un e-mail dans la liste pour consulter son contenu,
                  son statut, son destinataire et ses métadonnées techniques.
                </p>
              </div>
            )}
          </section>
        </div>
      </section>

      <style jsx>{`
        .emails-kpi-grid {
          display: grid;
          gap: 18px;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          margin: 24px 0 26px;
        }

        .emails-kpi-card,
        .emails-workspace-card {
          background: rgba(255, 255, 255, 0.96);
          border: 1px solid rgba(8, 126, 232, 0.16);
          border-radius: 24px;
          box-shadow: 0 18px 50px rgba(15, 23, 42, 0.055);
        }

        .emails-kpi-card {
          display: grid;
          gap: 8px;
          min-height: 120px;
          padding: 20px;
        }

        .emails-kpi-card.primary {
          background: linear-gradient(135deg, #0f7bd7, #11b5d8);
          color: #ffffff;
        }

        .emails-kpi-card span {
          color: #526783;
          font-size: 0.76rem;
          font-weight: 720;
          letter-spacing: 0.055em;
          text-transform: uppercase;
        }

        .emails-kpi-card.primary span,
        .emails-kpi-card.primary small,
        .emails-kpi-card.primary strong {
          color: #ffffff;
        }

        .emails-kpi-card strong {
          color: #001b44;
          font-size: 2rem;
          font-weight: 720;
          letter-spacing: -0.035em;
          line-height: 1;
        }

        .emails-kpi-card small {
          color: #526783;
          font-weight: 500;
          line-height: 1.45;
        }

        .emails-workspace-card {
          padding: 24px;
        }

        .emails-workspace-header {
          align-items: flex-start;
          display: flex;
          gap: 20px;
          justify-content: space-between;
          margin-bottom: 18px;
        }

        .emails-workspace-header span {
          color: #0065c8;
          display: inline-flex;
          font-size: 0.74rem;
          font-weight: 760;
          letter-spacing: 0.055em;
          margin-bottom: 8px;
          text-transform: uppercase;
        }

        .emails-workspace-header h2 {
          color: #071f4d;
          font-size: 1.55rem;
          font-weight: 720;
          letter-spacing: -0.015em;
          margin: 0 0 8px;
        }

        .emails-workspace-header p {
          color: #526783;
          font-weight: 460;
          line-height: 1.6;
          margin: 0;
          max-width: 780px;
        }

        .emails-refresh-button {
          background: linear-gradient(135deg, #0f7bd7, #11b5d8);
          border: 0;
          border-radius: 999px;
          color: #ffffff;
          cursor: pointer;
          font: inherit;
          font-weight: 720;
          min-height: 44px;
          padding: 0 20px;
          white-space: nowrap;
        }

        .emails-refresh-button:disabled {
          cursor: not-allowed;
          opacity: 0.62;
        }

        .emails-toolbar {
          display: grid;
          gap: 12px;
          grid-template-columns: minmax(0, 1fr) 210px 230px;
          margin-bottom: 20px;
        }

        .emails-toolbar input,
        .emails-toolbar select {
          background: #ffffff;
          border: 1px solid rgba(8, 126, 232, 0.22);
          border-radius: 999px;
          color: #0f172a;
          font: inherit;
          font-weight: 520;
          min-height: 46px;
          outline: none;
          padding: 0 16px;
          width: 100%;
        }

        .emails-toolbar input::placeholder {
          color: #7b8da7;
        }

        .emails-error {
          background: #fee2e2;
          border-radius: 16px;
          color: #991b1b;
          font-weight: 700;
          margin: 0 0 18px;
          padding: 14px 16px;
        }

        .emails-workspace-grid {
          align-items: stretch;
          display: grid;
          gap: 20px;
          grid-template-columns: 420px minmax(0, 1fr);
        }

        .emails-list-panel,
        .emails-detail-panel {
          background: #f8fbff;
          border: 1px solid rgba(8, 126, 232, 0.12);
          border-radius: 22px;
          min-height: 560px;
          padding: 18px;
        }

        .emails-list-heading {
          align-items: flex-start;
          display: flex;
          justify-content: space-between;
          margin-bottom: 14px;
        }

        .emails-list-heading h3,
        .emails-detail-content h3,
        .emails-empty-detail h3 {
          color: #071f4d;
          font-size: 1.25rem;
          font-weight: 720;
          letter-spacing: -0.015em;
          margin: 0 0 4px;
        }

        .emails-list-heading p,
        .emails-empty-detail p,
        .emails-detail-header p {
          color: #526783;
          font-weight: 460;
          line-height: 1.55;
          margin: 0;
        }

        .emails-list {
          display: grid;
          gap: 12px;
          max-height: 680px;
          overflow: auto;
          padding-right: 4px;
        }

        .email-item-premium {
          background: #ffffff;
          border: 1px solid rgba(8, 126, 232, 0.13);
          border-radius: 18px;
          color: #0f172a;
          cursor: pointer;
          display: grid;
          gap: 8px;
          padding: 15px;
          text-align: left;
          transition:
            background 0.18s ease,
            border-color 0.18s ease,
            transform 0.18s ease,
            box-shadow 0.18s ease;
          width: 100%;
        }

        .email-item-premium:hover,
        .email-item-premium.active {
          background: #eef6ff;
          border-color: rgba(5, 184, 202, 0.38);
          box-shadow: 0 14px 32px rgba(15, 23, 42, 0.055);
          transform: translateY(-1px);
        }

        .email-item-topline {
          align-items: center;
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }

        .email-item-premium strong {
          color: #071f4d;
          font-size: 0.96rem;
          font-weight: 700;
          line-height: 1.35;
        }

        .email-item-premium p,
        .email-item-premium small {
          color: #526783;
          font-weight: 480;
          margin: 0;
          word-break: break-word;
        }

        .email-status,
        .email-type {
          border-radius: 999px;
          display: inline-flex;
          font-size: 0.68rem;
          font-weight: 760;
          letter-spacing: 0.045em;
          padding: 6px 9px;
          text-transform: uppercase;
        }

        .email-status.sent {
          background: #dcfce7;
          color: #166534;
        }

        .email-status.failed {
          background: #fee2e2;
          color: #991b1b;
        }

        .email-status.pending {
          background: #fef3c7;
          color: #92400e;
        }

        .email-status.skipped,
        .email-type {
          background: #eaf4ff;
          color: #075db5;
        }

        .emails-detail-panel {
          background: #ffffff;
        }

        .emails-detail-content {
          display: grid;
          gap: 16px;
        }

        .emails-detail-header {
          border-bottom: 1px solid rgba(8, 126, 232, 0.12);
          padding-bottom: 16px;
        }

        .emails-detail-header h3 {
          font-size: 1.5rem;
          margin-top: 12px;
        }

        .emails-meta-grid {
          display: grid;
          gap: 12px;
          grid-template-columns: repeat(3, minmax(0, 1fr));
        }

        .emails-meta-grid article,
        .emails-error-box,
        .emails-content-box,
        .emails-technical-box {
          background: #f8fbff;
          border: 1px solid rgba(8, 126, 232, 0.12);
          border-radius: 18px;
          padding: 14px;
        }

        .emails-meta-grid span,
        .emails-error-box span,
        .emails-content-box span {
          color: #526783;
          display: block;
          font-size: 0.72rem;
          font-weight: 740;
          letter-spacing: 0.05em;
          margin-bottom: 7px;
          text-transform: uppercase;
        }

        .emails-meta-grid strong {
          color: #071f4d;
          display: block;
          font-weight: 640;
          word-break: break-word;
        }

        .emails-error-box {
          background: #fff1f2;
          border-color: #fecdd3;
        }

        .emails-error-box p {
          color: #991b1b;
          font-weight: 600;
          line-height: 1.6;
          margin: 0;
        }

        .emails-content-box pre,
        .emails-technical-box pre {
          color: #0f172a;
          font: inherit;
          font-size: 0.9rem;
          font-weight: 450;
          line-height: 1.7;
          margin: 0;
          white-space: pre-wrap;
          word-break: break-word;
        }

        .emails-technical-box summary {
          color: #075db5;
          cursor: pointer;
          font-weight: 720;
        }

        .emails-empty-text {
          color: #526783;
          font-weight: 560;
          line-height: 1.55;
          margin: 0;
          padding: 14px;
        }

        .emails-empty-detail {
          align-content: center;
          display: grid;
          justify-items: start;
          min-height: 500px;
          padding: 24px;
        }

        .emails-empty-detail span {
          color: #0065c8;
          font-size: 0.75rem;
          font-weight: 760;
          letter-spacing: 0.055em;
          text-transform: uppercase;
        }



        /* LOT 25C-L2 — finition lisibilité e-mails */
        .emails-workspace-card {
          padding: 28px !important;
        }

        .emails-workspace-header h2,
        .emails-detail-header h3,
        .emails-list-heading h3,
        .emails-empty-detail h3 {
          color: #071f4d !important;
          opacity: 1 !important;
        }

        .emails-workspace-header h2 {
          font-size: 1.65rem !important;
          font-weight: 780 !important;
        }

        .emails-workspace-header p,
        .emails-detail-header p,
        .emails-list-heading p,
        .emails-empty-detail p,
        .email-item-premium p,
        .email-item-premium small {
          color: #314765 !important;
          opacity: 1 !important;
        }

        .emails-workspace-grid {
          grid-template-columns: 380px minmax(0, 1fr) !important;
          gap: 18px !important;
        }

        .emails-list-panel,
        .emails-detail-panel {
          background: #ffffff !important;
          border-color: rgba(8, 126, 232, 0.2) !important;
          min-height: 0 !important;
        }

        .emails-list-panel {
          padding: 16px !important;
        }

        .emails-detail-panel {
          padding: 20px !important;
        }

        .emails-list {
          max-height: 560px !important;
        }

        .email-item-premium {
          background: #f9fcff !important;
          border-color: rgba(8, 126, 232, 0.22) !important;
        }

        .email-item-premium.active {
          background: #eaf7ff !important;
          border-color: rgba(8, 126, 232, 0.55) !important;
          box-shadow: 0 16px 36px rgba(15, 23, 42, 0.08) !important;
        }

        .email-item-premium strong {
          color: #071f4d !important;
          opacity: 1 !important;
          font-weight: 740 !important;
        }

        .emails-detail-header {
          background: linear-gradient(180deg, #f7fbff 0%, #ffffff 100%) !important;
          border: 1px solid rgba(8, 126, 232, 0.14) !important;
          border-radius: 20px !important;
          margin-bottom: 2px !important;
          padding: 18px !important;
        }

        .emails-detail-header h3 {
          font-size: clamp(1.25rem, 2.2vw, 1.8rem) !important;
          font-weight: 780 !important;
          line-height: 1.22 !important;
          margin-top: 10px !important;
        }

        .emails-detail-header p {
          font-size: .96rem !important;
          line-height: 1.6 !important;
          max-width: 860px !important;
        }

        .emails-overview-box {
          background: linear-gradient(135deg, rgba(8, 126, 232, 0.08), rgba(17, 181, 216, 0.08)) !important;
          border: 1px solid rgba(8, 126, 232, 0.18) !important;
          border-radius: 18px !important;
          display: grid !important;
          gap: 12px !important;
          grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
          padding: 14px !important;
        }

        .emails-overview-box div,
        .emails-meta-grid article {
          min-width: 0 !important;
        }

        .emails-overview-box span,
        .emails-meta-grid span,
        .emails-content-box span,
        .emails-error-box span {
          color: #516783 !important;
          font-size: .7rem !important;
          font-weight: 760 !important;
          letter-spacing: .055em !important;
          text-transform: uppercase !important;
        }

        .emails-overview-box strong {
          color: #071f4d !important;
          display: block !important;
          font-size: .93rem !important;
          font-weight: 720 !important;
          margin-top: 6px !important;
          overflow-wrap: anywhere !important;
        }

        .emails-meta-grid.compact {
          grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
        }

        .emails-meta-grid article,
        .emails-content-box,
        .emails-technical-box {
          background: #f9fcff !important;
          border-color: rgba(8, 126, 232, 0.18) !important;
          padding: 13px !important;
        }

        .emails-meta-grid strong {
          color: #071f4d !important;
          font-weight: 680 !important;
          opacity: 1 !important;
        }

        .emails-content-box {
          max-height: 330px !important;
          overflow: auto !important;
        }

        .emails-content-box pre,
        .emails-technical-box pre {
          color: #102a46 !important;
          font-size: .92rem !important;
          font-weight: 450 !important;
          line-height: 1.65 !important;
        }

        .emails-empty-detail {
          min-height: 320px !important;
        }

        @media (max-width: 1220px) {
          .emails-kpi-grid {
            grid-template-columns: repeat(3, minmax(0, 1fr));
          }

          .emails-workspace-grid {
            grid-template-columns: 1fr !important;
          }

          .emails-list-panel,
          .emails-detail-panel {
            min-height: auto;
          }

          .emails-list {
            max-height: 420px;
          }
        }

        @media (max-width: 820px) {
          .emails-kpi-grid,
          .emails-toolbar,
          .emails-meta-grid,
          .emails-meta-grid.compact,
          .emails-overview-box {
            grid-template-columns: 1fr !important;
          }

          .emails-workspace-header {
            flex-direction: column;
          }
        }
      `}</style>
    </AdminLayout>
  );
}
