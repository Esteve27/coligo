'use client';

import { useEffect, useMemo, useState } from 'react';
import { AdminLayout } from '../../components/AdminLayout';
import { fetchAdminJson, formatDate, formatMoney, getSavedToken } from '../../lib/api';

type ColisItem = {
  id: string;
  senderId?: string;
  title?: string;
  description?: string;
  category?: string;
  statut?: string;
  departureCountry?: string;
  departureCity?: string;
  arrivalCountry?: string;
  arrivalCity?: string;
  weightKg?: number | string;
  valueUsd?: number | string;
  declaredValueUsd?: number | string;
  isFragile?: boolean;
  createdAt?: string;
  updatedAt?: string;
};

function normalizeColissResponse(response: unknown): ColisItem[] {
  if (Array.isArray(response)) return response as ColisItem[];

  if (
    typeof response === 'object' &&
    response !== null &&
    'parcels' in response &&
    Array.isArray((response as { parcels: unknown }).parcels)
  ) {
    return (response as { parcels: ColisItem[] }).parcels;
  }

  if (
    typeof response === 'object' &&
    response !== null &&
    'data' in response &&
    Array.isArray((response as { data: unknown }).data)
  ) {
    return (response as { data: ColisItem[] }).data;
  }

  return [];
}

function statutLabel(statut?: string) {
  const labels: Record<string, string> = {
    draft: 'Brouillon',
    pending: 'En attente',
    available: 'Disponible',
    matched: 'Matché',
    booked: 'Réservé',
    picked_up: 'Récupéré',
    in_transit: 'En transit',
    delivered: 'Livré',
    cancelled: 'Annulé',
    disputed: 'Litige',
  };

  return labels[statut ?? 'pending'] ?? statut ?? '—';
}

function statutClass(statut?: string) {
  if (statut === 'delivered') return 'badge badge-success';
  if (statut === 'cancelled' || statut === 'disputed') return 'badge badge-danger';
  if (statut === 'booked' || statut === 'picked_up' || statut === 'in_transit') return 'badge badge-traveler';
  if (statut === 'pending' || statut === 'matched') return 'badge badge-warning';
  return 'badge badge-muted';
}

export default function AdminColissPage() {
  const [items, setItems] = useState<ColisItem[]>([]);
  const [search, setSearch] = useState('');
  const [statutFilter, setStatutFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadColiss() {
    setLoading(true);
    setError('');

    try {
      const token = getSavedToken();

      if (!token) {
        throw new Error('Token administrateur introuvable. Retournez au tableau de bord et reconnectez-vous.');
      }

      const response = await fetchAdminJson<unknown>('/parcels', token);
      setItems(normalizeColissResponse(response));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de charger les colis.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadColiss();
  }, []);

  const statutOptions = useMemo(() => {
    return Array.from(new Set(items.map((item) => item.statut).filter(Boolean))) as string[];
  }, [items]);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();

    return items.filter((item) => {
      const searchable = [
        item.id,
        item.senderId,
        item.title,
        item.description,
        item.category,
        item.departureCountry,
        item.departureCity,
        item.arrivalCountry,
        item.arrivalCity,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      const matchesSearch = !query || searchable.includes(query);
      const matchesStatut = statutFilter === 'all' || item.statut === statutFilter;

      return matchesSearch && matchesStatut;
    });
  }, [items, search, statutFilter]);

  const stats = useMemo(() => {
    return {
      total: items.length,
      available: items.filter((item) => item.statut === 'available').length,
      booked: items.filter((item) => item.statut === 'booked').length,
      delivered: items.filter((item) => item.statut === 'delivered').length,
    };
  }, [items]);

  return (
    <AdminLayout
      title="Colis"
      subtitle="Vue opérationnelle des colis publiés, réservés, livrés ou contestés."
    >
      <section className="grid resource-stats-grid">
        <article className="card stat-card">
          <p className="stat-label">Total</p>
          <strong className="stat-value">{stats.total}</strong>
          <span className="stat-helper">Colis enregistrés</span>
        </article>
        <article className="card stat-card">
          <p className="stat-label">Disponibles</p>
          <strong className="stat-value">{stats.available}</strong>
          <span className="stat-helper">En attente d’un voyageur</span>
        </article>
        <article className="card stat-card">
          <p className="stat-label">Réservés</p>
          <strong className="stat-value">{stats.booked}</strong>
          <span className="stat-helper">Avec réservation active</span>
        </article>
        <article className="card stat-card">
          <p className="stat-label">Livrés</p>
          <strong className="stat-value">{stats.delivered}</strong>
          <span className="stat-helper">Livraisons terminées</span>
        </article>
      </section>

      <section className="card table-card">
        <div className="table-toolbar">
          <div>
            <h2>Colis publiés</h2>
            <p>Recherche, statuts, routes et valeurs déclarées pour le suivi opérationnel.</p>
          </div>

          <div className="table-actions">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher un colis, une ville, un pays..."
            />
            <select
              value={statutFilter}
              onChange={(event) => setStatutFilter(event.target.value)}
            >
              <option value="all">Tous les statuts</option>
              {statutOptions.map((statut) => (
                <option key={statut} value={statut}>
                  {statutLabel(statut)}
                </option>
              ))}
            </select>
            <button type="button" className="btn secondary" onClick={loadColiss} disabled={loading}>
              {loading ? 'Chargement...' : 'Rafraîchir'}
            </button>
          </div>
        </div>

        {error ? <p className="error">{error}</p> : null}

        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Colis</th>
                <th>Route</th>
                <th>Poids</th>
                <th>Valeur</th>
                <th>Statut</th>
                <th>Créé le</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <p className="table-message">
                      {loading ? 'Chargement des colis...' : 'Aucun colis trouvé.'}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.title || item.category || 'Colis'}</strong>
                      <span className="muted-block">{item.id}</span>
                      <span className="muted-block">Expéditeur : {item.senderId ?? '—'}</span>
                    </td>
                    <td>
                      <span className="resource-route">
                        {item.departureCity ?? '—'}, {item.departureCountry ?? '—'} → {item.arrivalCity ?? '—'}, {item.arrivalCountry ?? '—'}
                      </span>
                    </td>
                    <td>{item.weightKg ?? '—'} kg</td>
                    <td>{formatMoney(item.valueUsd ?? item.declaredValueUsd ?? 0)}</td>
                    <td>
                      <span className={statutClass(item.statut)}>{statutLabel(item.statut)}</span>
                    </td>
                    <td>{formatDate(item.createdAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </AdminLayout>
  );
}
