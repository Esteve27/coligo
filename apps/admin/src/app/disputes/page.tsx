'use client';

import { useEffect, useMemo, useState } from 'react';
import { AdminConfirmAction, AdminConfirmModal } from '../../components/AdminConfirmModal';
import { AdminLayout } from '../../components/AdminLayout';
import {
  fetchAdminJson,
  formatDate,
  formatMoney,
  getSavedToken,
} from '../../lib/api';

type LitigeStatut =
  | 'open'
  | 'under_review'
  | 'resolved'
  | 'rejected'
  | 'cancelled'
  | string;

type LitigeResolution =
  | 'none'
  | 'refund_sender'
  | 'release_traveler_payment'
  | 'partial_refund'
  | 'close_no_action'
  | string;

type LitigeItem = {
  id: string;
  bookingId?: string;
  senderId?: string;
  travelerId?: string;
  openedById?: string;
  reason?: string;
  message?: string;
  statut?: LitigeStatut;
  resolution?: LitigeResolution;
  adminNote?: string;
  partialRefundUsd?: number;
  evidenceUrls?: string[];
  resolvedAt?: string;
  createdAt?: string;
  updatedAt?: string;
  sender?: {
    firstName?: string;
    lastName?: string;
    email?: string;
  };
  traveler?: {
    firstName?: string;
    lastName?: string;
    email?: string;
  };
  openedBy?: {
    firstName?: string;
    lastName?: string;
    email?: string;
  };
  booking?: {
    id?: string;
    statut?: string;
    paymentStatut?: string;
    priceUsd?: number;
    travelerPayoutUsd?: number;
  };
};

type DecisionState = Record<
  string,
  {
    resolution: LitigeResolution;
    adminNote: string;
    partialRefundUsd: string;
  }
>;

function getPersonName(person?: {
  firstName?: string;
  lastName?: string;
  email?: string;
}) {
  const fullName = `${person?.firstName ?? ''} ${person?.lastName ?? ''}`.trim();

  return fullName || person?.email || '—';
}

function getReasonLabel(reason?: string) {
  const labels: Record<string, string> = {
    parcel_not_delivered: 'Colis not delivered',
    not_delivered: 'Colis not delivered',
    parcel_damaged: 'Colis endommagé',
    damaged_parcel: 'Colis endommagé',
    wrong_item: 'Mauvais colis',
    payment_issue: 'Problème de paiement',
    traveler_no_show: 'Voyageur absent',
    sender_no_show: 'Expéditeur absent',
    prohibited_item: 'Objet interdit',
    late_delivery: 'Livraison en retard',
    lost_parcel: 'Colis perdu',
    other: 'Autre',
  };

  return labels[reason ?? 'other'] ?? reason ?? 'Autre';
}

function getStatutLabel(statut?: string) {
  const labels: Record<string, string> = {
    open: 'Ouvert',
    under_review: 'En analyse',
    resolved: 'Résoudred',
    rejected: 'Rejeté',
    cancelled: 'Annulé',
  };

  return labels[statut ?? 'open'] ?? statut ?? 'Ouvert';
}

function getResolutionLabel(resolution?: string) {
  const labels: Record<string, string> = {
    none: 'Aucune décision',
    refund_sender: 'Rembourser l’expéditeur',
    release_traveler_payment: 'Libérer le paiement voyageur',
    partial_refund: 'Remboursement partiel',
    close_no_action: 'Clôture sans action',
  };

  return labels[resolution ?? 'none'] ?? resolution ?? 'Aucune décision';
}

function getStatutBadgeClass(statut?: string) {
  const value = statut ?? 'open';

  if (value === 'resolved') return 'badge-success';
  if (value === 'under_review') return 'badge-warning';
  if (value === 'rejected' || value === 'cancelled') return 'badge-danger';

  return 'badge-muted';
}

function isFerméLitige(dispute: LitigeItem) {
  return ['resolved', 'rejected', 'cancelled'].includes(dispute.statut ?? '');
}

export default function AdminLitigesPage() {
  const [token, setToken] = useState('');
  const [disputes, setLitiges] = useState<LitigeItem[]>([]);
  const [decisionState, setDecisionState] = useState<DecisionState>({});
  const [loading, setLoading] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [confirmAction, setConfirmAction] = useState<AdminConfirmAction | null>(null);

  const stats = useMemo(() => {
    return {
      total: disputes.length,
      open: disputes.filter((item) => item.statut === 'open').length,
      review: disputes.filter((item) => item.statut === 'under_review').length,
      resolved: disputes.filter((item) => item.statut === 'resolved').length,
      rejected: disputes.filter((item) => item.statut === 'rejected').length,
    };
  }, [disputes]);

  useEffect(() => {
    const savedToken = getSavedToken();
    setToken(savedToken);

    if (savedToken) {
      loadLitiges(savedToken);
    }
  }, []);

  function getDecision(disputeId: string) {
    return (
      decisionState[disputeId] ?? {
        resolution: 'close_no_action',
        adminNote: '',
        partialRefundUsd: '',
      }
    );
  }

  function updateDecision(
    disputeId: string,
    key: 'resolution' | 'adminNote' | 'partialRefundUsd',
    value: string,
  ) {
    setDecisionState((current) => ({
      ...current,
      [disputeId]: {
        ...getDecision(disputeId),
        [key]: value,
      },
    }));
  }

  async function loadLitiges(tokenOverride?: string) {
    const currentToken = tokenOverride ?? token;

    if (!currentToken.trim()) {
      setError('Token admin manquant.');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const data = await fetchAdminJson<LitigeItem[]>('/disputes', currentToken);
      setLitiges(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de charger les litiges.',
      );
    } finally {
      setLoading(false);
    }
  }

  function markUnderReview(dispute: LitigeItem) {
    setConfirmAction({
      title: 'Mettre le dispute en analyse',
      message: 'Ce dossier sera marked comme étant en analyse par team admin.',
      details: `Litige : ${dispute.id}
Réservation : ${dispute.bookingId ?? '—'}
Motif : ${getReasonLabel(dispute.reason)}`,
      confirmLabel: 'Mettre en analyse',
      variant: 'warning',
      onConfirm: () => performMarkUnderReview(dispute),
    });
  }

  async function performMarkUnderReview(dispute: LitigeItem) {
    setActionLoadingId(dispute.id);
    setError('');
    setSuccess('');

    try {
      await fetchAdminJson(`/disputes/${dispute.id}/review`, token, {
        method: 'PATCH',
      });

      setSuccess('Litige mis en analyse.');
      await loadLitiges();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de mettre ce litige en analyse.',
      );
    } finally {
      setActionLoadingId('');
    }
  }

  function resolveLitige(dispute: LitigeItem) {
    const decision = getDecision(dispute.id);

    if (decision.resolution === 'partial_refund' && !decision.partialRefundUsd.trim()) {
      setError('Ajoute un montant de remboursement partiel avant de résoudre le dispute.');
      return;
    }

    setConfirmAction({
      title: 'Confirm la décision sur le dispute',
      message: `La décision "${getResolutionLabel(decision.resolution)}" sera appliquée au dossier.`,
      details: `Litige : ${dispute.id}
Réservation : ${dispute.bookingId ?? '—'}
Note admin : ${decision.adminNote.trim() || 'Aucune note'}`,
      confirmLabel: 'Appliquer la décision',
      variant:
        decision.resolution === 'refund_sender' ||
        decision.resolution === 'partial_refund'
          ? 'danger'
          : 'warning',
      onConfirm: () => performRésoudreLitige(dispute, decision),
    });
  }

  async function performRésoudreLitige(
    dispute: LitigeItem,
    decision: DecisionState[string],
  ) {
    setActionLoadingId(dispute.id);
    setError('');
    setSuccess('');

    try {
      await fetchAdminJson(`/disputes/${dispute.id}/resolve`, token, {
        method: 'PATCH',
        body: {
          resolution: decision.resolution,
          adminNote: decision.adminNote.trim() || undefined,
          partialRefundUsd:
            decision.resolution === 'partial_refund' &&
            decision.partialRefundUsd.trim()
              ? Number(decision.partialRefundUsd)
              : undefined,
        },
      });

      setSuccess('Litige résolu.');
      await loadLitiges();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de résoudre ce litige.',
      );
    } finally {
      setActionLoadingId('');
    }
  }

  return (
    <AdminLayout
      title="Gestion des litiges"
      subtitle="Analysez, suivez et résolvez les litiges ouverts par les expéditeurs ou les voyageurs."
      requireAuth={false}
    >
      <section className="grid disputes-stats-grid">
        <article className="card stat-card">
          <p className="stat-label">Total disputes</p>
          <strong className="stat-value">{stats.total}</strong>
          <span className="stat-helper">All cases</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Ouvert</p>
          <strong className="stat-value">{stats.open}</strong>
          <span className="stat-helper">En attente analyse</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">En analyse</p>
          <strong className="stat-value">{stats.review}</strong>
          <span className="stat-helper">Traitement admin</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Résolus</p>
          <strong className="stat-value">{stats.resolved}</strong>
          <span className="stat-helper">Decision appliquée</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Rejetés</p>
          <strong className="stat-value">{stats.rejected}</strong>
          <span className="stat-helper">Clôture sans action</span>
        </article>
      </section>

      <section className="card table-card">
        <div className="table-toolbar">
          <div>
            <h2>Litiges récents</h2>
            <p>
              Les litiges ouverts depuis l’espace client apparaissent ici.
            </p>
          </div>

          <div className="table-actions">
            <button
              type="button"
              className="btn secondary"
              onClick={() => loadLitiges()}
              disabled={loading}
            >
              {loading ? 'Chargement...' : 'Rafraîchir'}
            </button>
          </div>
        </div>

        {error ? <p className="error">{error}</p> : null}
        {success ? <p className="success-message">{success}</p> : null}

        {loading ? <p className="table-message">Chargement des disputes...</p> : null}

        {!loading && disputes.length === 0 ? (
          <p className="table-message">Aucun litige pour le moment.</p>
        ) : null}

        {!loading && disputes.length > 0 ? (
          <div className="disputes-list">
            {disputes.map((dispute) => {
              const decision = getDecision(dispute.id);
              const closed = isFerméLitige(dispute);
              const actionLoading = actionLoadingId === dispute.id;

              return (
                <article className="dispute-card" key={dispute.id}>
                  <div className="dispute-card-header">
                    <div>
                      <div className="booking-badges">
                        <span
                          className={`badge ${getStatutBadgeClass(
                            dispute.statut,
                          )}`}
                        >
                          {getStatutLabel(dispute.statut)}
                        </span>

                        <span className="badge badge-muted">
                          {getReasonLabel(dispute.reason)}
                        </span>
                      </div>

                      <h3>{getReasonLabel(dispute.reason)}</h3>

                      <p>{dispute.message || 'Aucun message fourni.'}</p>
                    </div>

                    <div className="dispute-meta">
                      <span>Créé le</span>
                      <strong>{formatDate(dispute.createdAt)}</strong>
                    </div>
                  </div>

                  <div className="dispute-grid">
                    <div>
                      <span>Réservation</span>
                      <strong>{dispute.bookingId ?? '—'}</strong>
                    </div>

                    <div>
                      <span>Expéditeur</span>
                      <strong>{getPersonName(dispute.sender)}</strong>
                    </div>

                    <div>
                      <span>Voyageur</span>
                      <strong>{getPersonName(dispute.traveler)}</strong>
                    </div>

                    <div>
                      <span>Ouvert par</span>
                      <strong>{getPersonName(dispute.openedBy)}</strong>
                    </div>
                  </div>

                  <div className="dispute-grid">
                    <div>
                      <span>Réservation statut</span>
                      <strong>{dispute.booking?.statut ?? '—'}</strong>
                    </div>

                    <div>
                      <span>Paiement</span>
                      <strong>{dispute.booking?.paymentStatut ?? '—'}</strong>
                    </div>

                    <div>
                      <span>Montant payé</span>
                      <strong>{formatMoney(dispute.booking?.priceUsd)}</strong>
                    </div>

                    <div>
                      <span>Reversement voyageur</span>
                      <strong>
                        {formatMoney(dispute.booking?.travelerPayoutUsd)}
                      </strong>
                    </div>
                  </div>

                  {dispute.evidenceUrls && dispute.evidenceUrls.length > 0 ? (
                    <div className="evidence-list">
                      {dispute.evidenceUrls.map((url, index) => (
                        <a
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          key={`${url}-${index}`}
                        >
                          Preuve {index + 1}
                        </a>
                      ))}
                    </div>
                  ) : null}

                  {closed ? (
                    <div className="resolved-dispute-box">
                      <div>
                        <span>Decision</span>
                        <strong>
                          {getResolutionLabel(dispute.resolution)}
                        </strong>
                      </div>

                      <div>
                        <span>Remboursement partiel</span>
                        <strong>
                          {formatMoney(dispute.partialRefundUsd)}
                        </strong>
                      </div>

                      <div>
                        <span>Résolu le</span>
                        <strong>{formatDate(dispute.resolvedAt)}</strong>
                      </div>

                      <div>
                        <span>Statut final</span>
                        <strong>{getStatutLabel(dispute.statut)}</strong>
                      </div>

                      {dispute.adminNote ? <p>{dispute.adminNote}</p> : null}
                    </div>
                  ) : (
                    <div className="dispute-actions-panel">
                      {dispute.statut === 'open' ? (
                        <button
                          type="button"
                          className="btn secondary"
                          disabled={actionLoading}
                          onClick={() => markUnderReview(dispute)}
                        >
                          {actionLoading
                            ? 'Mise en analyse...'
                            : 'Mettre en analyse'}
                        </button>
                      ) : null}

                      <div className="decision-grid">
                        <label>
                          Decision
                          <select
                            value={decision.resolution}
                            onChange={(event) =>
                              updateDecision(
                                dispute.id,
                                'resolution',
                                event.target.value,
                              )
                            }
                          >
                            <option value="close_no_action">
                              Clôture sans action
                            </option>
                            <option value="refund_sender">
                              Rembourser l’expéditeur
                            </option>
                            <option value="release_traveler_payment">
                              Libérer le paiement voyageur
                            </option>
                            <option value="partial_refund">
                              Remboursement partiel
                            </option>
                          </select>
                        </label>

                        <label>
                          Remboursement partiel USD
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={decision.partialRefundUsd}
                            onChange={(event) =>
                              updateDecision(
                                dispute.id,
                                'partialRefundUsd',
                                event.target.value,
                              )
                            }
                            placeholder="0.00"
                          />
                        </label>
                      </div>

                      <label className="resolution-note">
                        Note admin
                        <textarea
                          value={decision.adminNote}
                          onChange={(event) =>
                            updateDecision(
                              dispute.id,
                              'adminNote',
                              event.target.value,
                            )
                          }
                          placeholder="Expliquez la décision prise."
                        />
                      </label>

                      <button
                        type="button"
                        className="btn primary"
                        disabled={actionLoading}
                        onClick={() => resolveLitige(dispute)}
                      >
                        {actionLoading ? 'Résolution...' : 'Résoudre le litige'}
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        ) : null}
      </section>
      <AdminConfirmModal
        action={confirmAction}
        loading={Boolean(actionLoadingId)}
        onClose={() => setConfirmAction(null)}
      />
    </AdminLayout>
  );
}