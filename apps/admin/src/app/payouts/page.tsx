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

type PayoutStatut = 'payable' | 'paid' | 'failed' | 'cancelled';

type Payout = {
  id: string;
  bookingId: string;
  travelerId: string;
  senderId: string;
  parcelId?: string;
  tripId?: string;
  amountUsd: number | string;
  currency: string;
  provider: string;
  providerTransferId?: string | null;
  statut: PayoutStatut;
  metadata?: unknown;
  createdAt?: string;
  updatedAt?: string;
};

function normalizeReversementsResponse(response: unknown): Payout[] {
  if (Array.isArray(response)) {
    return response as Payout[];
  }

  if (
    typeof response === 'object' &&
    response !== null &&
    'payouts' in response &&
    Array.isArray((response as { payouts: unknown }).payouts)
  ) {
    return (response as { payouts: Payout[] }).payouts;
  }

  if (
    typeof response === 'object' &&
    response !== null &&
    'data' in response &&
    Array.isArray((response as { data: unknown }).data)
  ) {
    return (response as { data: Payout[] }).data;
  }

  return [];
}

function statutLabel(statut: PayoutStatut) {
  const labels: Record<PayoutStatut, string> = {
    payable: 'À payer',
    paid: 'Payé',
    failed: 'Échoué',
    cancelled: 'Annulé',
  };

  return labels[statut] ?? statut;
}

function statutClass(statut: PayoutStatut) {
  if (statut === 'paid') return 'badge badge-success';
  if (statut === 'payable') return 'badge badge-warning';
  if (statut === 'failed') return 'badge badge-danger';
  return 'badge badge-muted';
}

export default function ReversementsPage() {
  const [items, setItems] = useState<Payout[]>([]);
  const [statutFilter, setStatutFilter] = useState<'all' | PayoutStatut>('all');
  const [search, setSearch] = useState('');
  const [transferIdByPayoutId, setTransferIdByPayoutId] = useState<
    Record<string, string>
  >({});
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [confirmAction, setConfirmAction] = useState<AdminConfirmAction | null>(null);

  async function loadReversements() {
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

      const response = await fetchAdminJson<unknown>('/payouts', token);
      const normalized = normalizeReversementsResponse(response);

      setItems(normalized);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inconnue.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadReversements();
  }, []);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const query = search.toLowerCase();

      const matchesSearch =
        !query ||
        item.id.toLowerCase().includes(query) ||
        item.bookingId.toLowerCase().includes(query) ||
        item.senderId.toLowerCase().includes(query) ||
        item.travelerId.toLowerCase().includes(query) ||
        item.provider.toLowerCase().includes(query) ||
        item.providerTransferId?.toLowerCase().includes(query);

      const matchesStatut =
        statutFilter === 'all' || item.statut === statutFilter;

      return matchesSearch && matchesStatut;
    });
  }, [items, search, statutFilter]);

  const stats = useMemo(() => {
    const paid = items.filter((item) => item.statut === 'paid');
    const payable = items.filter((item) => item.statut === 'payable');
    const failed = items.filter((item) => item.statut === 'failed');

    const totalPayéUsd = paid.reduce(
      (sum, item) => sum + Number(item.amountUsd ?? 0),
      0,
    );

    const totalPayableUsd = payable.reduce(
      (sum, item) => sum + Number(item.amountUsd ?? 0),
      0,
    );

    return {
      total: items.length,
      paid: paid.length,
      payable: payable.length,
      failed: failed.length,
      totalPayéUsd,
      totalPayableUsd,
    };
  }, [items]);

  function markAsPayé(payout: Payout) {
    const providerTransferId =
      transferIdByPayoutId[payout.id]?.trim() ||
      payout.providerTransferId ||
      `tr_admin_${payout.id.slice(0, 8)}`;

    setConfirmAction({
      title: 'Marquer le payout comme payé',
      message: 'Cette action indique que le traveler payment a été exécuté.',
      details: `Reversement : ${payout.id}\nRéservation : ${payout.bookingId}\nMontant : ${formatMoney(payout.amountUsd)}\nRéférence : ${providerTransferId}`,
      confirmLabel: 'Mark as paid',
      variant: 'success',
      onConfirm: () => performMarkAsPayé(payout, providerTransferId),
    });
  }

  async function performMarkAsPayé(
    payout: Payout,
    providerTransferId: string,
  ) {
    setActionLoadingId(payout.id);
    setError('');
    setSuccess('');

    try {
      const token = getSavedToken();

      await fetchAdminJson(`/payouts/${payout.id}/mark-paid`, token, {
        method: 'PATCH',
        body: {
          providerTransferId,
        },
      });

      setSuccess('Reversement marqué comme payé avec succès.');
      await loadReversements();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inconnue.');
    } finally {
      setActionLoadingId('');
    }
  }

  return (
    <AdminLayout
      title="Reversements"
      subtitle="Suivez les montants à reverser aux voyageurs."
    >
      <section className="grid finance-stats-grid">
        <article className="card stat-card">
          <p className="stat-label">Total</p>
          <strong className="stat-value">{stats.total}</strong>
          <span className="stat-helper">Reversements créés</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Payés</p>
          <strong className="stat-value">{stats.paid}</strong>
          <span className="stat-helper">Transferts confirmés</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">À payer</p>
          <strong className="stat-value">{stats.payable}</strong>
          <span className="stat-helper">En attente de transfert</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Montant payé</p>
          <strong className="stat-value money-value">
            {formatMoney(stats.totalPayéUsd)}
          </strong>
          <span className="stat-helper">Déjà sent aux travelers</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Montant à payer</p>
          <strong className="stat-value money-value">
            {formatMoney(stats.totalPayableUsd)}
          </strong>
          <span className="stat-helper">À transférer</span>
        </article>
      </section>

      <section className="card table-card">
        <div className="table-toolbar">
          <div>
            <h2>Liste des payouts</h2>
            <p>{filteredItems.length} payout(s) affiché(s)</p>
          </div>

          <div className="table-actions">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher une réservation, un voyageur, un virement..."
            />

            <select
              value={statutFilter}
              onChange={(event) =>
                setStatutFilter(event.target.value as 'all' | PayoutStatut)
              }
            >
              <option value="all">Tous les statuts</option>
              <option value="payable">À payer</option>
              <option value="paid">Payés</option>
              <option value="failed">Échoués</option>
              <option value="cancelled">Annulés</option>
            </select>

            <button className="btn primary" onClick={loadReversements}>
              Rafraîchir
            </button>
          </div>
        </div>

        {error ? <p className="error">{error}</p> : null}
        {success ? <p className="success-message">{success}</p> : null}

        {loading ? (
          <p className="table-message">Chargement des payouts...</p>
        ) : (
          <div className="finance-list">
            {filteredItems.length === 0 ? (
              <p className="table-message">Aucun reversement trouvé.</p>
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
                      <span>Voyageur</span>
                      <strong>{item.travelerId}</strong>
                    </div>

                    <div>
                      <span>Expéditeur</span>
                      <strong>{item.senderId}</strong>
                    </div>

                    <div>
                      <span>Prestataire</span>
                      <strong>{item.provider}</strong>
                    </div>

                    <div>
                      <span>ID de virement</span>
                      <strong>{item.providerTransferId ?? '—'}</strong>
                    </div>
                  </div>

                  <div className="finance-amount-grid">
                    <div>
                      <span>Montant voyageur</span>
                      <strong>{formatMoney(item.amountUsd)}</strong>
                    </div>

                    <div>
                      <span>Devise</span>
                      <strong>{item.currency}</strong>
                    </div>

                    <div>
                      <span>Colis</span>
                      <strong>{item.parcelId ?? '—'}</strong>
                    </div>

                    <div>
                      <span>Trajet</span>
                      <strong>{item.tripId ?? '—'}</strong>
                    </div>
                  </div>

                  {item.statut === 'payable' ? (
                    <div className="finance-actions">
                      <input
                        value={transferIdByPayoutId[item.id] ?? ''}
                        onChange={(event) =>
                          setTransferIdByPayoutId((current) => ({
                            ...current,
                            [item.id]: event.target.value,
                          }))
                        }
                        placeholder="ID de virement prestataire..."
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