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

type PaiementStatut = 'pending' | 'paid' | 'failed' | 'cancelled' | 'refunded';

type Paiement = {
  id: string;
  bookingId: string;
  payerId: string;
  travelerId: string;
  parcelId?: string;
  tripId?: string;
  platformFixedFeeUsd?: number | string;
  weightFeeUsd?: number | string;
  platformCommissionUsd?: number | string;
  amountUsd: number | string;
  platformFeeUsd: number | string;
  travelerPayoutUsd: number | string;
  currency: string;
  provider: string;
  providerPaiementIntentId?: string | null;
  statut: PaiementStatut;
  metadata?: unknown;
  createdAt?: string;
  updatedAt?: string;
};

function normalizePaiementsResponse(response: unknown): Paiement[] {
  if (Array.isArray(response)) {
    return response as Paiement[];
  }

  if (
    typeof response === 'object' &&
    response !== null &&
    'payments' in response &&
    Array.isArray((response as { payments: unknown }).payments)
  ) {
    return (response as { payments: Paiement[] }).payments;
  }

  if (
    typeof response === 'object' &&
    response !== null &&
    'data' in response &&
    Array.isArray((response as { data: unknown }).data)
  ) {
    return (response as { data: Paiement[] }).data;
  }

  return [];
}

function statutLabel(statut: PaiementStatut) {
  const labels: Record<PaiementStatut, string> = {
    pending: 'En attente',
    paid: 'Payé',
    failed: 'Échoué',
    cancelled: 'Annulé',
    refunded: 'Remboursé',
  };

  return labels[statut] ?? statut;
}

function statutClass(statut: PaiementStatut) {
  if (statut === 'paid') return 'badge badge-success';
  if (statut === 'pending') return 'badge badge-warning';
  if (statut === 'failed') return 'badge badge-danger';
  if (statut === 'refunded') return 'badge badge-muted';
  return 'badge badge-muted';
}

export default function PaiementsPage() {
  const [items, setItems] = useState<Paiement[]>([]);
  const [statutFilter, setStatutFilter] = useState<'all' | PaiementStatut>('all');
  const [search, setSearch] = useState('');
  const [providerIdByPaiementId, setPrestataireIdByPaiementId] = useState<
    Record<string, string>
  >({});
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [confirmAction, setConfirmAction] = useState<AdminConfirmAction | null>(null);

  async function loadPaiements() {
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

      const response = await fetchAdminJson<unknown>('/payments', token);
      const normalized = normalizePaiementsResponse(response);

      setItems(normalized);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inconnue.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPaiements();
  }, []);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const query = search.toLowerCase();

      const matchesSearch =
        !query ||
        item.id.toLowerCase().includes(query) ||
        item.bookingId.toLowerCase().includes(query) ||
        item.payerId.toLowerCase().includes(query) ||
        item.travelerId.toLowerCase().includes(query) ||
        item.provider.toLowerCase().includes(query) ||
        item.providerPaiementIntentId?.toLowerCase().includes(query);

      const matchesStatut =
        statutFilter === 'all' || item.statut === statutFilter;

      return matchesSearch && matchesStatut;
    });
  }, [items, search, statutFilter]);

  const stats = useMemo(() => {
    const paid = items.filter((item) => item.statut === 'paid');
    const pending = items.filter((item) => item.statut === 'pending');
    const failed = items.filter((item) => item.statut === 'failed');

    const grossRevenue = paid.reduce(
      (sum, item) => sum + Number(item.amountUsd ?? 0),
      0,
    );

    const platformFees = paid.reduce(
      (sum, item) => sum + Number(item.platformFeeUsd ?? 0),
      0,
    );

    const travelerReversements = paid.reduce(
      (sum, item) => sum + Number(item.travelerPayoutUsd ?? 0),
      0,
    );

    return {
      total: items.length,
      paid: paid.length,
      pending: pending.length,
      failed: failed.length,
      grossRevenue,
      platformFees,
      travelerReversements,
    };
  }, [items]);

  function markAsPayé(payment: Paiement) {
    const providerPaiementIntentId =
      providerIdByPaiementId[payment.id]?.trim() ||
      payment.providerPaiementIntentId ||
      `pi_admin_${payment.id.slice(0, 8)}`;

    setConfirmAction({
      title: 'Marquer le payment comme payé',
      message: 'Cette action mettra à jour le statut financier de la booking côté admin.',
      details: `Paiement : ${payment.id}\nRéservation : ${payment.bookingId}\nMontant : ${formatMoney(payment.amountUsd)}\nRéférence : ${providerPaiementIntentId}`,
      confirmLabel: 'Mark as paid',
      variant: 'success',
      onConfirm: () => performMarkAsPayé(payment, providerPaiementIntentId),
    });
  }

  async function performMarkAsPayé(
    payment: Paiement,
    providerPaiementIntentId: string,
  ) {
    setActionLoadingId(payment.id);
    setError('');
    setSuccess('');

    try {
      const token = getSavedToken();

      await fetchAdminJson(`/payments/${payment.id}/mark-paid`, token, {
        method: 'PATCH',
        body: {
          providerPaiementIntentId,
        },
      });

      setSuccess('Paiement marked comme payé avec succès.');
      await loadPaiements();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inconnue.');
    } finally {
      setActionLoadingId('');
    }
  }

  return (
    <AdminLayout
      title="Paiements"
      subtitle="Suivez les transactions de paiement et les règlements des expéditeurs."
    >
      <section className="grid finance-stats-grid">
        <article className="card stat-card">
          <p className="stat-label">Total</p>
          <strong className="stat-value">{stats.total}</strong>
          <span className="stat-helper">Paiements créés</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Payés</p>
          <strong className="stat-value">{stats.paid}</strong>
          <span className="stat-helper">Confirmés</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">En attente</p>
          <strong className="stat-value">{stats.pending}</strong>
          <span className="stat-helper">À confirmer</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Revenus bruts</p>
          <strong className="stat-value money-value">
            {formatMoney(stats.grossRevenue)}
          </strong>
          <span className="stat-helper">Somme payée par les senders</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Frais plateforme</p>
          <strong className="stat-value money-value">
            {formatMoney(stats.platformFees)}
          </strong>
          <span className="stat-helper">Revenus ColiGo</span>
        </article>
      </section>

      <section className="card table-card">
        <div className="table-toolbar">
          <div>
            <h2>Liste des payments</h2>
            <p>{filteredItems.length} payment(s) affiché(s)</p>
          </div>

          <div className="table-actions">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher une réservation, un payeur, un prestataire..."
            />

            <select
              value={statutFilter}
              onChange={(event) =>
                setStatutFilter(event.target.value as 'all' | PaiementStatut)
              }
            >
              <option value="all">Tous les statuts</option>
              <option value="pending">En attente</option>
              <option value="paid">Payés</option>
              <option value="failed">Échoués</option>
              <option value="cancelled">Annulés</option>
              <option value="refunded">Remboursés</option>
            </select>

            <button className="btn primary" onClick={loadPaiements}>
              Rafraîchir
            </button>
          </div>
        </div>

        {error ? <p className="error">{error}</p> : null}
        {success ? <p className="success-message">{success}</p> : null}

        {loading ? (
          <p className="table-message">Chargement des payments...</p>
        ) : (
          <div className="finance-list">
            {filteredItems.length === 0 ? (
              <p className="table-message">Aucun paiement trouvé.</p>
            ) : (
              filteredItems.map((item) => (
                <article className="finance-card" key={item.id}>
                  <div className="finance-card-header">
                    <div>
                      <span className={statutClass(item.statut)}>
                        {statutLabel(item.statut)}
                      </span>
                      <h3>{formatMoney(item.amountUsd)}</h3>
                      <p>Réservation : {item.bookingId}</p>
                    </div>

                    <div className="finance-meta">
                      <span>Créé le</span>
                      <strong>{formatDate(item.createdAt)}</strong>
                    </div>
                  </div>

                  <div className="finance-grid">
                    <div>
                      <span>Payeur</span>
                      <strong>{item.payerId}</strong>
                    </div>

                    <div>
                      <span>Voyageur</span>
                      <strong>{item.travelerId}</strong>
                    </div>

                    <div>
                      <span>Prestataire</span>
                      <strong>{item.provider}</strong>
                    </div>

                    <div>
                      <span>Paiement Intent</span>
                      <strong>{item.providerPaiementIntentId ?? '—'}</strong>
                    </div>
                  </div>

                  <div className="finance-amount-grid">
                    <div>
                      <span>Montant total</span>
                      <strong>{formatMoney(item.amountUsd)}</strong>
                    </div>

                    <div>
                      <span>Frais plateforme</span>
                      <strong>{formatMoney(item.platformFeeUsd)}</strong>
                    </div>

                    <div>
                      <span>Reversement voyageur</span>
                      <strong>{formatMoney(item.travelerPayoutUsd)}</strong>
                    </div>

                    <div>
                      <span>Devise</span>
                      <strong>{item.currency}</strong>
                    </div>
                  </div>

                  {item.statut === 'pending' ? (
                    <div className="finance-actions">
                      <input
                        value={providerIdByPaiementId[item.id] ?? ''}
                        onChange={(event) =>
                          setPrestataireIdByPaiementId((current) => ({
                            ...current,
                            [item.id]: event.target.value,
                          }))
                        }
                        placeholder="Prestataire PaiementIntent ID..."
                      />

                      <button
                        className="btn primary"
                        onClick={() => markAsPayé(item)}
                        disabled={actionLoadingId === item.id}
                      >
                        {actionLoadingId === item.id
                          ? 'Traitement...'
                          : 'Mark as paid'}
                      </button>
                    </div>
                  ) : null}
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