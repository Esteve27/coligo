'use client';

import { useEffect, useMemo, useState } from 'react';
import { AdminConfirmAction, AdminConfirmModal } from '../../components/AdminConfirmModal';
import { AdminLayout } from '../../components/AdminLayout';
import { fetchAdminJson, formatDate, getSavedToken } from '../../lib/api';

type KycStatus = 'pending' | 'approved' | 'rejected';

type KycVerification = {
  id: string;
  userId: string;
  documentType: string;
  documentFrontUrl?: string;
  documentBackUrl?: string;
  selfieUrl?: string;
  status: KycStatus;
  rejectionReason?: string | null;
  reviewedById?: string | null;
  reviewedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

function normalizeKycResponse(response: unknown): KycVerification[] {
  if (Array.isArray(response)) {
    return response as KycVerification[];
  }

  if (
    typeof response === 'object' &&
    response !== null &&
    'kyc' in response &&
    Array.isArray((response as { kyc: unknown }).kyc)
  ) {
    return (response as { kyc: KycVerification[] }).kyc;
  }

  if (
    typeof response === 'object' &&
    response !== null &&
    'verifications' in response &&
    Array.isArray((response as { verifications: unknown }).verifications)
  ) {
    return (response as { verifications: KycVerification[] }).verifications;
  }

  if (
    typeof response === 'object' &&
    response !== null &&
    'data' in response &&
    Array.isArray((response as { data: unknown }).data)
  ) {
    return (response as { data: KycVerification[] }).data;
  }

  return [];
}

function statusLabel(status: KycStatus) {
  if (status === 'approved') return 'Approuvé';
  if (status === 'rejected') return 'Rejeté';
  return 'En attente';
}

function statusClass(status: KycStatus) {
  if (status === 'approved') return 'badge badge-success';
  if (status === 'rejected') return 'badge badge-danger';
  return 'badge badge-warning';
}

function documentTypeLabel(type: string) {
  const labels: Record<string, string> = {
    passport: 'Passeport',
    national_id: 'Carte nationale',
    driver_license: 'Permis de conduire',
  };

  return labels[type] ?? type;
}

export default function KycPage() {
  const [items, setItems] = useState<KycVerification[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | KycStatus>('all');
  const [search, setSearch] = useState('');
  const [rejectReasonById, setRejectReasonById] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [confirmAction, setConfirmAction] = useState<AdminConfirmAction | null>(null);

  async function loadKyc() {
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const token = getSavedToken();

      if (!token) {
        throw new Error(
          'Token administrateur introuvable. Retournez au tableau de bord et reconnectez-vous.',
        );
      }

      const response = await fetchAdminJson<unknown>('/kyc', token);
      const normalized = normalizeKycResponse(response);

      setItems(normalized);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inconnue.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadKyc();
  }, []);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const query = search.toLowerCase();

      const matchesSearch =
        !query ||
        item.id.toLowerCase().includes(query) ||
        item.userId.toLowerCase().includes(query) ||
        item.documentType.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === 'all' || item.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [items, search, statusFilter]);

  const stats = useMemo(() => {
    return {
      total: items.length,
      pending: items.filter((item) => item.status === 'pending').length,
      approved: items.filter((item) => item.status === 'approved').length,
      rejected: items.filter((item) => item.status === 'rejected').length,
    };
  }, [items]);

  function approveKyc(id: string) {
    setConfirmAction({
      title: 'Approuver la vérification KYC',
      message: 'Le compte utilisateur sera considéré comme vérifié pour les actions sensibles.',
      details: `Demande KYC : ${id}`,
      confirmLabel: 'Approuver',
      variant: 'success',
      onConfirm: () => performApproveKyc(id),
    });
  }

  async function performApproveKyc(id: string) {
    setActionLoadingId(id);
    setError('');
    setSuccess('');

    try {
      const token = getSavedToken();

      await fetchAdminJson(`/kyc/${id}/review`, token, {
        method: 'PATCH',
        body: {
          status: 'approved',
        },
      });

      setSuccess('Demande KYC approuvée avec succès.');
      await loadKyc();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inconnue.');
    } finally {
      setActionLoadingId('');
    }
  }

  function rejectKyc(id: string) {
    const rejectionReason = rejectReasonById[id]?.trim();

    if (!rejectionReason) {
      setError('Ajoutez une raison de rejet avant de rejeter la demande.');
      return;
    }

    setConfirmAction({
      title: 'Rejeter la vérification KYC',
      message: 'La demande sera rejetée et le motif sera visible pour le suivi admin.',
      details: `Demande KYC : ${id}\nMotif : ${rejectionReason}`,
      confirmLabel: 'Rejeter',
      variant: 'danger',
      onConfirm: () => performRejectKyc(id, rejectionReason),
    });
  }

  async function performRejectKyc(id: string, rejectionReason: string) {
    setActionLoadingId(id);
    setError('');
    setSuccess('');

    try {
      const token = getSavedToken();

      await fetchAdminJson(`/kyc/${id}/review`, token, {
        method: 'PATCH',
        body: {
          status: 'rejected',
          rejectionReason,
        },
      });

      setSuccess('Demande KYC rejetée avec succès.');
      await loadKyc();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inconnue.');
    } finally {
      setActionLoadingId('');
    }
  }

  return (
    <AdminLayout
      title="KYC"
      subtitle="Validation des documents d’identité des utilisateurs."
    >
      <section className="grid kyc-stats-grid">
        <article className="card stat-card">
          <p className="stat-label">Total</p>
          <strong className="stat-value">{stats.total}</strong>
          <span className="stat-helper">Demandes KYC</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">En attente</p>
          <strong className="stat-value">{stats.pending}</strong>
          <span className="stat-helper">À traiter</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Approuvées</p>
          <strong className="stat-value">{stats.approved}</strong>
          <span className="stat-helper">Identités validées</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Rejetées</p>
          <strong className="stat-value">{stats.rejected}</strong>
          <span className="stat-helper">À corriger</span>
        </article>
      </section>

      <section className="card table-card">
        <div className="table-toolbar">
          <div>
            <h2>Demandes KYC</h2>
            <p>{filteredItems.length} demande(s) affichée(s)</p>
          </div>

          <div className="table-actions">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher un ID, un utilisateur, un document..."
            />

            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as 'all' | KycStatus)
              }
            >
              <option value="all">Tous les statuts</option>
              <option value="pending">En attente</option>
              <option value="approved">Approuvées</option>
              <option value="rejected">Rejetées</option>
            </select>

            <button className="btn primary" onClick={loadKyc}>
              Rafraîchir
            </button>
          </div>
        </div>

        {error ? <p className="error">{error}</p> : null}
        {success ? <p className="success-message">{success}</p> : null}

        {loading ? (
          <p className="table-message">Chargement des demandes KYC...</p>
        ) : (
          <div className="kyc-list">
            {filteredItems.length === 0 ? (
              <p className="table-message">Aucune demande KYC trouvée.</p>
            ) : (
              filteredItems.map((item) => (
                <article className="kyc-card" key={item.id}>
                  <div className="kyc-card-header">
                    <div>
                      <span className={statusClass(item.status)}>
                        {statusLabel(item.status)}
                      </span>
                      <h3>{documentTypeLabel(item.documentType)}</h3>
                      <p>Utilisateur : {item.userId}</p>
                    </div>

                    <div className="kyc-meta">
                      <span>Créée le</span>
                      <strong>{formatDate(item.createdAt)}</strong>
                    </div>
                  </div>

                  <div className="kyc-documents">
                    {item.documentFrontUrl ? (
                      <a href={item.documentFrontUrl} target="_blank">
                        Document recto
                      </a>
                    ) : (
                      <span>Recto indisponible</span>
                    )}

                    {item.documentBackUrl ? (
                      <a href={item.documentBackUrl} target="_blank">
                        Document verso
                      </a>
                    ) : (
                      <span>Verso indisponible</span>
                    )}

                    {item.selfieUrl ? (
                      <a href={item.selfieUrl} target="_blank">
                        Selfie
                      </a>
                    ) : (
                      <span>Selfie indisponible</span>
                    )}
                  </div>

                  {item.rejectionReason ? (
                    <div className="rejection-box">
                      <strong>Raison du rejet</strong>
                      <p>{item.rejectionReason}</p>
                    </div>
                  ) : null}

                  {item.status === 'pending' ? (
                    <div className="kyc-actions">
                      <button
                        className="btn primary"
                        onClick={() => approveKyc(item.id)}
                        disabled={actionLoadingId === item.id}
                      >
                        {actionLoadingId === item.id
                          ? 'Traitement...'
                          : 'Approuver'}
                      </button>

                      <input
                        value={rejectReasonById[item.id] ?? ''}
                        onChange={(event) =>
                          setRejectReasonById((current) => ({
                            ...current,
                            [item.id]: event.target.value,
                          }))
                        }
                        placeholder="Raison du rejet..."
                      />

                      <button
                        className="btn danger"
                        onClick={() => rejectKyc(item.id)}
                        disabled={actionLoadingId === item.id}
                      >
                        Rejeter
                      </button>
                    </div>
                  ) : (
                    <div className="reviewed-box">
                      <span>Revue le {formatDate(item.reviewedAt ?? undefined)}</span>
                      {item.reviewedById ? (
                        <strong>Par admin {item.reviewedById}</strong>
                      ) : null}
                    </div>
                  )}
                </article>
              ))
            )}
          </div>
        )}
      </section>
      <AdminConfirmModal
        action={confirmAction}
        loading={Boolean(actionLoadingId)}
        onClose={() => setConfirmAction(null)}
      />
    </AdminLayout>
  );
}