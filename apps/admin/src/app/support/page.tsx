'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import { AdminConfirmAction, AdminConfirmModal } from '../../components/AdminConfirmModal';
import { AdminLayout } from '../../components/AdminLayout';
import { fetchAdminJson, formatDate, getSavedToken } from '../../lib/api';

type SupportTicketStatut =
  | 'open'
  | 'in_progress'
  | 'resolved'
  | 'closed';

type SupportTicketPriority =
  | 'low'
  | 'normal'
  | 'high'
  | 'urgent';

type SupportTicketCategory =
  | 'booking'
  | 'payment'
  | 'dispute'
  | 'parcel'
  | 'trip'
  | 'account'
  | 'technical'
  | 'other';

type SupportUser = {
  id: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  role?: string;
};

type SupportTicketMessage = {
  id: string;
  ticketId: string;
  senderId: string;
  sender?: SupportUser;
  message: string;
  isAdmin: boolean;
  isInternalNote: boolean;
  createdAt: string;
};

type SupportTicket = {
  id: string;
  demandeerId: string;
  demandeer?: SupportUser;
  assignedAdminId?: string;
  assignedAdmin?: SupportUser;
  statut: SupportTicketStatut;
  priority: SupportTicketPriority;
  category: SupportTicketCategory;
  subject: string;
  description: string;
  relatedRéservationId?: string;
  relatedColisId?: string;
  relatedTrajetId?: string;
  relatedPaiementId?: string;
  relatedLitigeId?: string;
  lastMessageAt?: string;
  resolvedAt?: string;
  closedAt?: string;
  adminNote?: string;
  messages?: SupportTicketMessage[];
  createdAt: string;
  updatedAt: string;
};

type SupportStats = {
  total: number;
  open: number;
  inProgress: number;
  resolved: number;
  closed: number;
  urgent: number;
};

function getStatutLabel(statut: SupportTicketStatut) {
  const labels: Record<SupportTicketStatut, string> = {
    open: 'Ouvert',
    in_progress: 'En cours',
    resolved: 'Résolu',
    closed: 'Fermé',
  };

  return labels[statut];
}

function getPriorityLabel(priority: SupportTicketPriority) {
  const labels: Record<SupportTicketPriority, string> = {
    low: 'Faible',
    normal: 'Normal',
    high: 'Élevée',
    urgent: 'Urgente',
  };

  return labels[priority];
}

function getCategoryLabel(category: SupportTicketCategory) {
  const labels: Record<SupportTicketCategory, string> = {
    booking: 'Réservation',
    payment: 'Paiement',
    dispute: 'Litige',
    parcel: 'Colis',
    trip: 'Trajet',
    account: 'Compte',
    technical: 'Technique',
    other: 'Autre',
  };

  return labels[category];
}

function getStatutClass(statut: SupportTicketStatut) {
  if (statut === 'open') return 'support-admin-badge statut-open';
  if (statut === 'in_progress') return 'support-admin-badge statut-progress';
  if (statut === 'resolved') return 'support-admin-badge statut-resolved';

  return 'support-admin-badge statut-closed';
}

function getPriorityClass(priority: SupportTicketPriority) {
  if (priority === 'urgent') return 'support-admin-badge priority-urgent';
  if (priority === 'high') return 'support-admin-badge priority-high';
  if (priority === 'low') return 'support-admin-badge priority-low';

  return 'support-admin-badge priority-normal';
}

function getUserName(user?: SupportUser) {
  if (!user) return 'Utilisateur inconnu';

  const fullName = `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim();

  return fullName || user.email || user.id;
}

function getLastActivity(ticket: SupportTicket) {
  return ticket.lastMessageAt ?? ticket.updatedAt ?? ticket.createdAt;
}

function truncate(value: string, max = 130) {
  if (value.length <= max) return value;

  return `${value.slice(0, max)}...`;
}

export default function AdminSupportPage() {
  const [token, setToken] = useState('');
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [stats, setStats] = useState<SupportStats>({
    total: 0,
    open: 0,
    inProgress: 0,
    resolved: 0,
    closed: 0,
    urgent: 0,
  });
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(
    null,
  );
  const [search, setSearch] = useState('');
  const [statutFilter, setStatutFilter] = useState<
    'all' | SupportTicketStatut
  >('all');
  const [priorityFilter, setPriorityFilter] = useState<
    'all' | SupportTicketPriority
  >('all');
  const [categoryFilter, setCategoryFilter] = useState<
    'all' | SupportTicketCategory
  >('all');
  const [reply, setReply] = useState('');
  const [adminNote, setAdminNote] = useState('');
  const [nextStatut, setNextStatut] = useState<SupportTicketStatut>('open');
  const [nextPriority, setNextPriority] =
    useState<SupportTicketPriority>('normal');
  const [assignToMe, setAssignToMe] = useState(true);
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [loading, setLoading] = useState(false);
  const [replying, setReplying] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [confirmAction, setConfirmAction] = useState<AdminConfirmAction | null>(null);

  const filteredTickets = useMemo(() => {
    const query = search.trim().toLowerCase();

    return tickets.filter((ticket) => {
      const matchesSearch =
        !query ||
        [
          ticket.id,
          ticket.subject,
          ticket.description,
          ticket.statut,
          ticket.priority,
          ticket.category,
          ticket.demandeer?.email,
          ticket.demandeer?.firstName,
          ticket.demandeer?.lastName,
          ticket.relatedRéservationId,
          ticket.relatedColisId,
          ticket.relatedTrajetId,
          ticket.relatedPaiementId,
          ticket.relatedLitigeId,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(query);

      const matchesStatut =
        statutFilter === 'all' || ticket.statut === statutFilter;

      const matchesPriority =
        priorityFilter === 'all' || ticket.priority === priorityFilter;

      const matchesCategory =
        categoryFilter === 'all' || ticket.category === categoryFilter;

      return (
        matchesSearch && matchesStatut && matchesPriority && matchesCategory
      );
    });
  }, [tickets, search, statutFilter, priorityFilter, categoryFilter]);

  useEffect(() => {
    const savedToken = getSavedToken();

    setToken(savedToken);

    if (savedToken) {
      loadSupportDashboard(savedToken);
    }
  }, []);

  async function loadSupportDashboard(tokenOverride?: string) {
    const currentToken = tokenOverride ?? token;

    if (!currentToken) {
      setError('Token admin manquant.');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const [statsResponse, ticketsResponse] = await Promise.all([
        fetchAdminJson<SupportStats>(
          '/support-tickets/admin/stats',
          currentToken,
        ),
        fetchAdminJson<SupportTicket[]>(
          '/support-tickets/admin/all',
          currentToken,
        ),
      ]);

      setStats(statsResponse);
      setTickets(ticketsResponse);

      if (selectedTicket) {
        const refreshed = ticketsResponse.find(
          (ticket) => ticket.id === selectedTicket.id,
        );

        if (refreshed) {
          setSelectedTicket(refreshed);
          setNextStatut(refreshed.statut);
          setNextPriority(refreshed.priority);
          setAdminNote(refreshed.adminNote ?? '');
        } else {
          setSelectedTicket(ticketsResponse[0] ?? null);
        }
      } else {
        const firstTicket = ticketsResponse[0] ?? null;
        setSelectedTicket(firstTicket);
        if (firstTicket) {
          setNextStatut(firstTicket.statut);
          setNextPriority(firstTicket.priority);
          setAdminNote(firstTicket.adminNote ?? '');
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de charger les tickets support.',
      );
    } finally {
      setLoading(false);
    }
  }

  async function selectTicket(ticketId: string) {
    if (!token) return;

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const ticket = await fetchAdminJson<SupportTicket>(
        `/support-tickets/${ticketId}`,
        token,
      );

      setSelectedTicket(ticket);
      setNextStatut(ticket.statut);
      setNextPriority(ticket.priority);
      setAdminNote(ticket.adminNote ?? '');
      setReply('');
      setIsInternalNote(false);
      setAssignToMe(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de charger le détail du ticket.',
      );
    } finally {
      setLoading(false);
    }
  }

  async function replyToTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!token || !selectedTicket) return;

    if (!reply.trim()) {
      setError('La réponse ne peut pas être vide.');
      return;
    }

    setReplying(true);
    setError('');
    setSuccess('');

    try {
      const updatedTicket = await fetchAdminJson<SupportTicket>(
        `/support-tickets/admin/${selectedTicket.id}/messages`,
        token,
        {
          method: 'POST',
          body: {
            message: reply.trim(),
            isInternalNote,
          },
        },
      );

      setSelectedTicket(updatedTicket);
      setReply('');
      setIsInternalNote(false);
      setSuccess(
        isInternalNote
          ? 'Note interne ajoutée au ticket.'
          : 'Réponse support envoyée.',
      );

      await loadSupportDashboard(token);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible d’ajouter la réponse.',
      );
    } finally {
      setReplying(false);
    }
  }

  function updateTicketStatut(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!token || !selectedTicket) return;

    setConfirmAction({
      title: 'Mettre à jour le ticket support',
      message: 'Le statut, la priorité et la note admin du ticket seront mis à jour.',
      details: `Ticket : ${selectedTicket.id}\nNouveau statut : ${getStatutLabel(nextStatut)}\nPriorité : ${getPriorityLabel(nextPriority)}\nAssignation : ${assignToMe ? 'à moi' : 'inchangée'}`,
      confirmLabel: 'Mettre à jour',
      variant: nextStatut === 'closed' || nextStatut === 'resolved' ? 'success' : 'warning',
      onConfirm: () => performUpdateTicketStatut(),
    });
  }

  async function performUpdateTicketStatut() {
    if (!token || !selectedTicket) return;

    setUpdating(true);
    setError('');
    setSuccess('');

    try {
      const updatedTicket = await fetchAdminJson<SupportTicket>(
        `/support-tickets/admin/${selectedTicket.id}/statut`,
        token,
        {
          method: 'PATCH',
          body: {
            statut: nextStatut,
            priority: nextPriority,
            adminNote: adminNote.trim() || undefined,
            assignToMe,
          },
        },
      );

      setSelectedTicket(updatedTicket);
      setNextStatut(updatedTicket.statut);
      setNextPriority(updatedTicket.priority);
      setAdminNote(updatedTicket.adminNote ?? '');
      setSuccess('Ticket support mis à jour.');

      await loadSupportDashboard(token);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de modifier le ticket support.',
      );
    } finally {
      setUpdating(false);
    }
  }

  return (
    <AdminLayout
      title="Support utilisateurs"
      subtitle="Traitez les demandes de support créées par les utilisateurs ColiGo."
    >
      <section className="support-admin-stats">
        <article>
          <span>Total</span>
          <strong>{stats.total}</strong>
          <small>Tickets support</small>
        </article>

        <article>
          <span>Ouvert</span>
          <strong>{stats.open}</strong>
          <small>À traiter</small>
        </article>

        <article>
          <span>En cours</span>
          <strong>{stats.inProgress}</strong>
          <small>Assignés / actifs</small>
        </article>

        <article>
          <span>Résolus</span>
          <strong>{stats.resolved}</strong>
          <small>Demandes traitées</small>
        </article>

        <article>
          <span>Urgentes</span>
          <strong>{stats.urgent}</strong>
          <small>Priorité haute</small>
        </article>
      </section>

      {error ? <section className="support-admin-alert error">{error}</section> : null}

      {success ? (
        <section className="support-admin-alert success">{success}</section>
      ) : null}

      <section className="support-admin-layout">
        <aside className="support-admin-card ticket-list-card">
          <div className="support-admin-card-header">
            <div>
              <h2>Tickets support</h2>
              <p>Filtrez les demandes et ouvrez rapidement un ticket utilisateur.</p>
            </div>

            <button
              type="button"
              onClick={() => loadSupportDashboard()}
              disabled={loading || !token}
            >
              Rafraîchir
            </button>
          </div>

          <div className="support-admin-filters">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher un sujet, un e-mail, un ID ou une catégorie..."
            />

            <select
              value={statutFilter}
              onChange={(event) =>
                setStatutFilter(event.target.value as 'all' | SupportTicketStatut)
              }
            >
              <option value="all">Tous les statuts</option>
              <option value="open">Ouvert</option>
              <option value="in_progress">En cours</option>
              <option value="resolved">Résolus</option>
              <option value="closed">Fermés</option>
            </select>

            <select
              value={priorityFilter}
              onChange={(event) =>
                setPriorityFilter(
                  event.target.value as 'all' | SupportTicketPriority,
                )
              }
            >
              <option value="all">Toutes les priorités</option>
              <option value="low">Faible</option>
              <option value="normal">Normal</option>
              <option value="high">Élevée</option>
              <option value="urgent">Urgente</option>
            </select>

            <select
              value={categoryFilter}
              onChange={(event) =>
                setCategoryFilter(
                  event.target.value as 'all' | SupportTicketCategory,
                )
              }
            >
              <option value="all">Toutes les catégories</option>
              <option value="booking">Réservation</option>
              <option value="payment">Paiement</option>
              <option value="dispute">Litige</option>
              <option value="parcel">Colis</option>
              <option value="trip">Trajet</option>
              <option value="account">Compte</option>
              <option value="technical">Technique</option>
              <option value="other">Autre</option>
            </select>
          </div>

          <div className="support-admin-ticket-list">
            {loading ? (
              <p className="support-admin-empty">Chargement...</p>
            ) : null}

            {!loading && filteredTickets.length === 0 ? (
              <p className="support-admin-empty">Aucun ticket trouvé.</p>
            ) : null}

            {!loading &&
              filteredTickets.map((ticket) => (
                <button
                  type="button"
                  key={ticket.id}
                  className={
                    selectedTicket?.id === ticket.id
                      ? 'support-admin-ticket active'
                      : 'support-admin-ticket'
                  }
                  onClick={() => selectTicket(ticket.id)}
                >
                  <div className="support-admin-ticket-top">
                    <span className={getStatutClass(ticket.statut)}>
                      {getStatutLabel(ticket.statut)}
                    </span>

                    <span className={getPriorityClass(ticket.priority)}>
                      {getPriorityLabel(ticket.priority)}
                    </span>
                  </div>

                  <strong>{ticket.subject}</strong>

                  <p>{truncate(ticket.description)}</p>

                  <div className="support-admin-ticket-meta">
                    <span>{getCategoryLabel(ticket.category)}</span>
                    <span>{getUserName(ticket.demandeer)}</span>
                    <span>{formatDate(getLastActivity(ticket))}</span>
                  </div>
                </button>
              ))}
          </div>
        </aside>

        <section className="support-admin-card ticket-detail-card">
          {!selectedTicket ? (
            <div className="support-admin-empty-detail">
              <span>Support ColiGo</span>
              <h2>Sélectionner un ticket</h2>
              <p>
                Ouvrez une demande support pour répondre à l’utilisateur,
                modifier son statut ou assigner à un administrateur.
              </p>
            </div>
          ) : (
            <div className="support-admin-detail">
              <div className="support-admin-detail-header">
                <div>
                  <span>{getCategoryLabel(selectedTicket.category)}</span>
                  <h2>{selectedTicket.subject}</h2>
                  <p>{selectedTicket.description}</p>
                </div>

                <div className="support-admin-detail-badges">
                  <span className={getStatutClass(selectedTicket.statut)}>
                    {getStatutLabel(selectedTicket.statut)}
                  </span>

                  <span className={getPriorityClass(selectedTicket.priority)}>
                    {getPriorityLabel(selectedTicket.priority)}
                  </span>
                </div>
              </div>

              <div className="support-admin-info-grid">
                <article>
                  <span>Demandeur</span>
                  <strong>{getUserName(selectedTicket.demandeer)}</strong>
                  <small>{selectedTicket.demandeer?.email ?? '—'}</small>
                </article>

                <article>
                  <span>Assigné à</span>
                  <strong>
                    {selectedTicket.assignedAdmin
                      ? getUserName(selectedTicket.assignedAdmin)
                      : 'Non assigné'}
                  </strong>
                  <small>{selectedTicket.assignedAdmin?.email ?? '—'}</small>
                </article>

                <article>
                  <span>Créé le</span>
                  <strong>{formatDate(selectedTicket.createdAt)}</strong>
                  <small>Dernière activité : {formatDate(getLastActivity(selectedTicket))}</small>
                </article>
              </div>

              <div className="support-admin-related">
                <span>Références liées</span>

                <div>
                  <strong>Réservation : {selectedTicket.relatedRéservationId ?? '—'}</strong>
                  <strong>Colis : {selectedTicket.relatedColisId ?? '—'}</strong>
                  <strong>Trajet : {selectedTicket.relatedTrajetId ?? '—'}</strong>
                  <strong>Paiement : {selectedTicket.relatedPaiementId ?? '—'}</strong>
                  <strong>Litige : {selectedTicket.relatedLitigeId ?? '—'}</strong>
                </div>
              </div>

              <div className="support-admin-conversation">
                <h3>Conversation</h3>

                {selectedTicket.messages?.length ? (
                  selectedTicket.messages.map((message) => (
                    <article
                      key={message.id}
                      className={
                        message.isInternalNote
                          ? 'support-admin-message internal'
                          : message.isAdmin
                            ? 'support-admin-message admin'
                            : 'support-admin-message user'
                      }
                    >
                      <div>
                        <strong>
                          {message.isInternalNote
                            ? 'Note interne'
                            : message.isAdmin
                              ? 'Support ColiGo'
                              : getUserName(message.sender)}
                        </strong>

                        <span>{formatDate(message.createdAt)}</span>
                      </div>

                      <p>{message.message}</p>
                    </article>
                  ))
                ) : (
                  <p className="support-admin-empty">Aucun message.</p>
                )}
              </div>

              <form className="support-admin-update-form" onSubmit={updateTicketStatut}>
                <h3>Traitement admin</h3>

                <div className="support-admin-form-grid">
                  <label>
                    Statut
                    <select
                      value={nextStatut}
                      onChange={(event) =>
                        setNextStatut(event.target.value as SupportTicketStatut)
                      }
                    >
                      <option value="open">Ouvert</option>
                      <option value="in_progress">En cours</option>
                      <option value="resolved">Résolu</option>
                      <option value="closed">Fermé</option>
                    </select>
                  </label>

                  <label>
                    Priorité
                    <select
                      value={nextPriority}
                      onChange={(event) =>
                        setNextPriority(
                          event.target.value as SupportTicketPriority,
                        )
                      }
                    >
                      <option value="low">Faible</option>
                      <option value="normal">Normal</option>
                      <option value="high">Élevée</option>
                      <option value="urgent">Urgente</option>
                    </select>
                  </label>
                </div>

                <label>
                  Note admin
                  <textarea
                    value={adminNote}
                    onChange={(event) => setAdminNote(event.target.value)}
                    placeholder="Note interne de traitement..."
                    rows={4}
                  />
                </label>

                <label className="support-admin-checkbox">
                  <input
                    type="checkbox"
                    checked={assignToMe}
                    onChange={(event) => setAssignToMe(event.target.checked)}
                  />
                  M’assigner ce ticket
                </label>

                <button type="submit" disabled={updating}>
                  {updating ? 'Mise à jour...' : 'Mettre à jour le ticket'}
                </button>
              </form>

              <form className="support-admin-reply-form" onSubmit={replyToTicket}>
                <h3>Répondre</h3>

                <label>
                  Message
                  <textarea
                    value={reply}
                    onChange={(event) => setReply(event.target.value)}
                    placeholder="Écrire une réponse au client ou une note interne..."
                    rows={5}
                  />
                </label>

                <label className="support-admin-checkbox">
                  <input
                    type="checkbox"
                    checked={isInternalNote}
                    onChange={(event) => setIsInternalNote(event.target.checked)}
                  />
                  Note interne uniquement
                </label>

                <button type="submit" disabled={replying || !reply.trim()}>
                  {replying
                    ? 'Envoi...'
                    : isInternalNote
                      ? 'Ajouter la note interne'
                      : 'Répondre au client'}
                </button>
              </form>
            </div>
          )}
        </section>
      </section>

      <style jsx>{`
        .support-admin-stats {
          display: grid;
          gap: 18px;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          margin-bottom: 30px;
        }

        .support-admin-stats article,
        .support-admin-card {
          background: rgba(255, 255, 255, 0.96);
          border: 1px solid rgba(8, 126, 232, 0.16);
          border-radius: 24px;
          box-shadow: 0 18px 50px rgba(15, 23, 42, 0.055);
        }

        .support-admin-stats article {
          display: grid;
          gap: 8px;
          min-height: 112px;
          padding: 20px;
        }

        .support-admin-stats span {
          color: #52637f;
          font-size: 0.72rem;
          font-weight: 780;
          letter-spacing: 0.045em;
          text-transform: uppercase;
        }

        .support-admin-stats strong {
          color: #06204d;
          font-size: 1.85rem;
          font-weight: 760;
          letter-spacing: -0.035em;
        }

        .support-admin-stats small {
          color: #425775;
          font-weight: 520;
        }

        .support-admin-alert {
          border-radius: 18px;
          font-weight: 760;
          margin-bottom: 18px;
          padding: 14px 16px;
        }

        .support-admin-alert.error {
          background: #fee2e2;
          color: #991b1b;
        }

        .support-admin-alert.success {
          background: #dcfce7;
          color: #166534;
        }

        .support-admin-layout {
          align-items: start;
          display: grid;
          gap: 24px;
          grid-template-columns: minmax(390px, 440px) minmax(0, 1fr);
        }

        .support-admin-card {
          padding: 22px;
        }

        .ticket-list-card {
          position: sticky;
          top: 18px;
        }

        .support-admin-card-header,
        .support-admin-detail-header {
          align-items: flex-start;
          display: flex;
          gap: 16px;
          justify-content: space-between;
          margin-bottom: 18px;
        }

        .support-admin-card-header h2,
        .support-admin-detail-header h2,
        .support-admin-empty-detail h2 {
          color: #071f4d;
          font-size: 1.35rem;
          font-weight: 760;
          letter-spacing: -0.02em;
          margin: 0;
        }

        .support-admin-card-header p,
        .support-admin-detail-header p,
        .support-admin-empty-detail p {
          color: #425775;
          font-weight: 520;
          line-height: 1.62;
          margin: 7px 0 0;
        }

        .support-admin-card-header button,
        .support-admin-update-form button,
        .support-admin-reply-form button {
          background: linear-gradient(135deg, #0f6fd6, #11b5d8);
          border: none;
          border-radius: 999px;
          color: #ffffff;
          cursor: pointer;
          font: inherit;
          font-weight: 760;
          min-height: 42px;
          padding: 0 18px;
          white-space: nowrap;
        }

        .support-admin-card-header button:disabled,
        .support-admin-update-form button:disabled,
        .support-admin-reply-form button:disabled {
          cursor: not-allowed;
          opacity: 0.58;
        }

        .support-admin-filters {
          background: #f8fbff;
          border: 1px solid rgba(8, 126, 232, 0.12);
          border-radius: 20px;
          display: grid;
          gap: 10px;
          margin-bottom: 16px;
          padding: 12px;
        }

        .support-admin-filters input,
        .support-admin-filters select,
        .support-admin-update-form select,
        .support-admin-update-form textarea,
        .support-admin-reply-form textarea {
          background: #ffffff;
          border: 1px solid rgba(8, 126, 232, 0.24);
          border-radius: 14px;
          color: #071f4d;
          font: inherit;
          font-weight: 520;
          outline: none;
          padding: 12px 14px;
          width: 100%;
        }

        .support-admin-filters input::placeholder,
        .support-admin-update-form textarea::placeholder,
        .support-admin-reply-form textarea::placeholder {
          color: #72829a;
        }

        .support-admin-ticket-list {
          display: grid;
          gap: 12px;
          max-height: 760px;
          overflow: auto;
          padding-right: 4px;
        }

        .support-admin-ticket {
          background: #ffffff;
          border: 1px solid rgba(8, 126, 232, 0.14);
          border-radius: 20px;
          color: #071f4d;
          cursor: pointer;
          display: grid;
          gap: 10px;
          padding: 16px;
          text-align: left;
          transition:
            background 0.18s ease,
            border-color 0.18s ease,
            box-shadow 0.18s ease,
            transform 0.18s ease;
        }

        .support-admin-ticket:hover,
        .support-admin-ticket.active {
          background: #eef7ff;
          border-color: rgba(5, 184, 202, 0.42);
          box-shadow: 0 14px 30px rgba(8, 126, 232, 0.10);
          transform: translateY(-1px);
        }

        .support-admin-ticket-top,
        .support-admin-detail-badges {
          display: flex;
          flex-wrap: wrap;
          gap: 7px;
        }

        .support-admin-ticket strong {
          color: #071f4d;
          font-size: 0.98rem;
          font-weight: 780;
          line-height: 1.25;
        }

        .support-admin-ticket p {
          color: #425775;
          font-size: 0.86rem;
          font-weight: 450;
          line-height: 1.5;
          margin: 0;
        }

        .support-admin-ticket-meta {
          border-top: 1px solid rgba(8, 126, 232, 0.10);
          color: #52637f;
          display: grid;
          gap: 4px;
          font-size: 0.78rem;
          font-weight: 560;
          padding-top: 10px;
        }

        .support-admin-badge {
          border-radius: 999px;
          display: inline-flex;
          font-size: 0.67rem;
          font-weight: 780;
          letter-spacing: 0.04em;
          padding: 6px 9px;
          text-transform: uppercase;
        }

        .statut-open { background: #dbeafe; color: #075db5; }
        .statut-progress { background: #fef3c7; color: #92400e; }
        .statut-resolved { background: #dcfce7; color: #166534; }
        .statut-closed { background: #e2e8f0; color: #475569; }
        .priority-normal { background: #eef6ff; color: #075db5; }
        .priority-low { background: #ecfeff; color: #0f766e; }
        .priority-high { background: #ffedd5; color: #9a3412; }
        .priority-urgent { background: #fee2e2; color: #991b1b; }

        .support-admin-empty {
          color: #425775;
          font-weight: 560;
          line-height: 1.55;
          margin: 0;
          padding: 14px;
        }

        .support-admin-empty-detail {
          align-content: center;
          background: linear-gradient(135deg, rgba(239, 247, 255, 0.86), rgba(255, 255, 255, 0.96));
          border: 1px dashed rgba(8, 126, 232, 0.24);
          border-radius: 22px;
          display: grid;
          justify-items: start;
          min-height: 360px;
          padding: 28px;
        }

        .support-admin-empty-detail span,
        .support-admin-detail-header span {
          color: #0065c8;
          display: inline-flex;
          font-size: 0.74rem;
          font-weight: 780;
          letter-spacing: 0.045em;
          margin-bottom: 8px;
          text-transform: uppercase;
        }

        .support-admin-detail-badges {
          justify-content: flex-end;
          min-width: 170px;
        }

        .support-admin-detail-header {
          background: linear-gradient(135deg, #f7fbff, #ffffff);
          border: 1px solid rgba(8, 126, 232, 0.12);
          border-radius: 22px;
          padding: 18px;
        }

        .support-admin-info-grid {
          display: grid;
          gap: 12px;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          margin-bottom: 14px;
        }

        .support-admin-info-grid article,
        .support-admin-related {
          background: #f8fbff;
          border: 1px solid rgba(8, 126, 232, 0.12);
          border-radius: 18px;
          padding: 14px;
        }

        .support-admin-info-grid span,
        .support-admin-related span {
          color: #52637f;
          display: block;
          font-size: 0.72rem;
          font-weight: 760;
          letter-spacing: 0.045em;
          margin-bottom: 6px;
          text-transform: uppercase;
        }

        .support-admin-info-grid strong,
        .support-admin-related strong {
          color: #071f4d;
          display: block;
          font-weight: 720;
          line-height: 1.35;
          word-break: break-word;
        }

        .support-admin-info-grid small {
          color: #52637f;
          display: block;
          font-weight: 480;
          margin-top: 4px;
          word-break: break-word;
        }

        .support-admin-related {
          display: grid;
          gap: 10px;
          margin-bottom: 16px;
        }

        .support-admin-related div {
          display: grid;
          gap: 8px;
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }

        .support-admin-conversation {
          background: #ffffff;
          border: 1px solid rgba(8, 126, 232, 0.12);
          border-radius: 22px;
          display: grid;
          gap: 12px;
          margin-bottom: 18px;
          padding: 18px;
        }

        .support-admin-conversation h3,
        .support-admin-update-form h3,
        .support-admin-reply-form h3 {
          color: #071f4d;
          font-size: 1.04rem;
          font-weight: 760;
          margin: 0;
        }

        .support-admin-message {
          border-radius: 18px;
          display: grid;
          gap: 8px;
          padding: 14px;
        }

        .support-admin-message.admin { background: #eef6ff; border: 1px solid rgba(8, 126, 232, 0.15); }
        .support-admin-message.user { background: #f8fbff; border: 1px solid rgba(8, 126, 232, 0.1); }
        .support-admin-message.internal { background: #fef3c7; border: 1px solid rgba(245, 158, 11, 0.24); }

        .support-admin-message div {
          align-items: center;
          display: flex;
          gap: 8px;
          justify-content: space-between;
        }

        .support-admin-message strong { color: #071f4d; font-weight: 760; }
        .support-admin-message span { color: #52637f; font-size: 0.78rem; font-weight: 520; }
        .support-admin-message p { color: #071f4d; font-weight: 460; line-height: 1.65; margin: 0; white-space: pre-wrap; }

        .support-admin-update-form,
        .support-admin-reply-form {
          background: #f8fbff;
          border: 1px solid rgba(8, 126, 232, 0.12);
          border-radius: 22px;
          display: grid;
          gap: 14px;
          margin-top: 16px;
          padding: 18px;
        }

        .support-admin-update-form label,
        .support-admin-reply-form label {
          color: #0f315f;
          display: grid;
          font-size: 0.82rem;
          font-weight: 720;
          gap: 7px;
        }

        .support-admin-form-grid {
          display: grid;
          gap: 14px;
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }

        .support-admin-checkbox {
          align-items: center;
          display: flex !important;
          flex-direction: row;
          gap: 10px !important;
        }

        .support-admin-checkbox input { height: 18px; width: 18px; }

        @media (max-width: 1120px) {
          .support-admin-layout { grid-template-columns: 1fr; }
          .ticket-list-card { position: static; }
          .support-admin-ticket-list { max-height: 480px; }
        }

        @media (max-width: 760px) {
          .support-admin-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .support-admin-card-header, .support-admin-detail-header { flex-direction: column; }
          .support-admin-info-grid, .support-admin-form-grid, .support-admin-related div { grid-template-columns: 1fr; }
        }
      `}</style>
      <AdminConfirmModal
        action={confirmAction}
        loading={updating}
        onClose={() => setConfirmAction(null)}
      />
    </AdminLayout>
  );
}