'use client';

import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useLanguage } from '../../lib/useLanguage';
import { type Language } from '../../lib/i18n';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

type SupportTicketStatus =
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

type SupportTicketUser = {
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
  sender?: SupportTicketUser;
  message: string;
  isAdmin: boolean;
  isInternalNote: boolean;
  createdAt: string;
};

type SupportTicket = {
  id: string;
  requesterId: string;
  requester?: SupportTicketUser;
  assignedAdminId?: string;
  assignedAdmin?: SupportTicketUser;
  status: SupportTicketStatus;
  priority: SupportTicketPriority;
  category: SupportTicketCategory;
  subject: string;
  description: string;
  relatedBookingId?: string;
  relatedParcelId?: string;
  relatedTripId?: string;
  relatedPaymentId?: string;
  relatedDisputeId?: string;
  lastMessageAt?: string;
  resolvedAt?: string;
  closedAt?: string;
  adminNote?: string;
  messages?: SupportTicketMessage[];
  createdAt: string;
  updatedAt: string;
};

const supportText = {
  fr: {
    navHome: 'Accueil',
    navAccount: 'Mon compte',
    navBookings: 'Mes réservations',
    navMessages: 'Messages',
    navWallet: 'Portefeuille',
    heroEyebrow: 'Support humain',
    heroTitle: 'Centre d\'assistance',
    heroDesc:
      'Suivez vos demandes de support créées par ColiGo Assistance. Quand l\'IA détecte qu\'une intervention humaine est nécessaire, un ticket est généré automatiquement et transmis à l\'équipe ColiGo.',
    heroRefresh: 'Actualiser',
    alertMustLogin: 'Vous devez être connecté pour utiliser le support ColiGo.',
    statTotal: 'Total',
    statTotalSub: 'Tickets créés',
    statOpen: 'Ouverts',
    statOpenSub: 'En attente',
    statInProgress: 'En cours',
    statInProgressSub: 'Traitement support',
    statResolved: 'Résolus',
    statResolvedSub: 'Demandes réglées',
    statUrgent: 'Urgents',
    statUrgentSub: 'Priorité haute',
    listTitle: 'Mes tickets',
    listDesc: 'Suivez vos demandes d\'assistance.',
    searchPlaceholder: 'Rechercher un ticket...',
    filterAllStatuses: 'Tous les statuts',
    filterAllCategories: 'Toutes les catégories',
    emptyTickets:
      'Aucun ticket trouvé. Si votre situation nécessite une intervention humaine, ColiGo Assistance créera automatiquement un ticket pendant l\'échange.',
    statusOpen: 'Ouvert',
    statusInProgress: 'En cours',
    statusResolved: 'Résolu',
    statusClosed: 'Clôturé',
    priorityLow: 'Faible',
    priorityNormal: 'Normal',
    priorityHigh: 'Élevée',
    priorityUrgent: 'Urgent',
    categoryBooking: 'Réservation',
    categoryPayment: 'Paiement',
    categoryDispute: 'Litige',
    categoryParcel: 'Colis',
    categoryTrip: 'Trajet',
    categoryAccount: 'Compte',
    categoryTechnical: 'Technique',
    categoryOther: 'Autre',
    newTicketTitle: 'Ouvrir une demande',
    newTicketDesc:
      'Décrivez votre problème. L\'équipe ColiGo vous répondra dans ce ticket.',
    newTicketSubject: 'Sujet',
    newTicketSubjectPlaceholder: 'Résumez votre demande en une phrase',
    newTicketCategory: 'Catégorie',
    newTicketPriority: 'Priorité',
    newTicketMessage: 'Description',
    newTicketMessagePlaceholder:
      'Expliquez votre problème avec le plus de détails utiles possible.',
    newTicketSubmit: 'Envoyer ma demande',
    newTicketSending: 'Envoi...',
    newTicketSuccess:
      'Votre demande a été reçue. L\'équipe ColiGo vous répondra dans ce ticket.',
    newTicketErrorSubject: 'Veuillez indiquer un sujet (5 caractères minimum).',
    newTicketErrorMessage:
      'Veuillez décrire votre problème (20 caractères minimum).',
    newTicketError: 'Impossible d\'envoyer votre demande. Veuillez réessayer.',
    metaCreatedOn: 'Créé le',
    metaLastActivity: 'Dernière activité',
    metaAssignedTo: 'Assigné à',
    metaUnassigned: 'Non assigné',
    relatedRefs: 'Références liées',
    conversationTitle: 'Conversation support',
    noMessages: 'Aucun message pour ce ticket.',
    supportAgentName: 'Support ColiGo',
    userFallback: 'Utilisateur',
    closedAlert:
      'Ce ticket est fermé. Si le problème persiste, échangez avec ColiGo Assistance pour ouvrir une nouvelle demande.',
    replyLabel: 'Répondre au support',
    replyPlaceholder: 'Écrivez votre réponse...',
    replySending: 'Envoi...',
    replySubmit: 'Envoyer la réponse',
    emptyDetailEyebrow: 'Assistance ColiGo',
    emptyDetailTitle: 'Sélectionner un ticket',
    emptyDetailDesc:
      'Les tickets sont créés automatiquement par ColiGo Assistance lorsqu\'une situation nécessite une intervention humaine. Vous pouvez ensuite suivre ici le traitement et répondre au support.',
    emptyDetailBack: 'Retour à mes réservations',
    errorMustLogin: 'Vous devez être connecté pour consulter le support.',
    errorLoadTickets: 'Impossible de charger les tickets de support.',
    errorLoadTicket: 'Impossible de charger ce ticket.',
    errorEmptyMessage: 'Le message ne peut pas être vide.',
    errorReplyFailed: 'Impossible d\'envoyer la réponse.',
    successReply: 'Réponse ajoutée au ticket.',
  },
  en: {
    navHome: 'Home',
    navAccount: 'My account',
    navBookings: 'My bookings',
    navMessages: 'Messages',
    navWallet: 'Wallet',
    heroEyebrow: 'Human support',
    heroTitle: 'Help center',
    heroDesc:
      'Track your support requests created by ColiGo Assistance. When the AI detects that a human intervention is needed, a ticket is automatically generated and sent to the ColiGo team.',
    heroRefresh: 'Refresh',
    alertMustLogin: 'You must be logged in to use ColiGo support.',
    statTotal: 'Total',
    statTotalSub: 'Tickets created',
    statOpen: 'Open',
    statOpenSub: 'Pending',
    statInProgress: 'In progress',
    statInProgressSub: 'Being handled',
    statResolved: 'Resolved',
    statResolvedSub: 'Requests resolved',
    statUrgent: 'Urgent',
    statUrgentSub: 'High priority',
    listTitle: 'My tickets',
    listDesc: 'Track your support requests.',
    searchPlaceholder: 'Search a ticket...',
    filterAllStatuses: 'All statuses',
    filterAllCategories: 'All categories',
    emptyTickets:
      'No tickets found. If your situation requires a human intervention, ColiGo Assistance will automatically create a ticket during the conversation.',
    statusOpen: 'Open',
    statusInProgress: 'In progress',
    statusResolved: 'Resolved',
    statusClosed: 'Closed',
    priorityLow: 'Low',
    priorityNormal: 'Normal',
    priorityHigh: 'High',
    priorityUrgent: 'Urgent',
    categoryBooking: 'Booking',
    categoryPayment: 'Payment',
    categoryDispute: 'Dispute',
    categoryParcel: 'Parcel',
    categoryTrip: 'Trip',
    categoryAccount: 'Account',
    categoryTechnical: 'Technical',
    categoryOther: 'Other',
    newTicketTitle: 'Open a request',
    newTicketDesc:
      'Describe your problem. The ColiGo team will answer inside this ticket.',
    newTicketSubject: 'Subject',
    newTicketSubjectPlaceholder: 'Summarise your request in one sentence',
    newTicketCategory: 'Category',
    newTicketPriority: 'Priority',
    newTicketMessage: 'Description',
    newTicketMessagePlaceholder:
      'Explain your problem with as much useful detail as possible.',
    newTicketSubmit: 'Send my request',
    newTicketSending: 'Sending...',
    newTicketSuccess:
      'Your request has been received. The ColiGo team will answer inside this ticket.',
    newTicketErrorSubject: 'Please enter a subject (5 characters minimum).',
    newTicketErrorMessage:
      'Please describe your problem (20 characters minimum).',
    newTicketError: 'Unable to send your request. Please try again.',
    metaCreatedOn: 'Created on',
    metaLastActivity: 'Last activity',
    metaAssignedTo: 'Assigned to',
    metaUnassigned: 'Unassigned',
    relatedRefs: 'Related references',
    conversationTitle: 'Support conversation',
    noMessages: 'No messages for this ticket.',
    supportAgentName: 'ColiGo Support',
    userFallback: 'User',
    closedAlert:
      'This ticket is closed. If the issue persists, talk to ColiGo Assistance to open a new request.',
    replyLabel: 'Reply to support',
    replyPlaceholder: 'Write your reply...',
    replySending: 'Sending...',
    replySubmit: 'Send reply',
    emptyDetailEyebrow: 'ColiGo Assistance',
    emptyDetailTitle: 'Select a ticket',
    emptyDetailDesc:
      'Tickets are automatically created by ColiGo Assistance when a situation requires human intervention. You can then track the progress and reply to support here.',
    emptyDetailBack: 'Back to my bookings',
    errorMustLogin: 'You must be logged in to access support.',
    errorLoadTickets: 'Unable to load support tickets.',
    errorLoadTicket: 'Unable to load this ticket.',
    errorEmptyMessage: 'The message cannot be empty.',
    errorReplyFailed: 'Unable to send the reply.',
    successReply: 'Reply added to the ticket.',
  },
};

type SupportT = (typeof supportText)['fr'];

function normalizeToken(token: string) {
  return token.replace(/^Bearer\s+/i, '').trim();
}

function getSavedToken() {
  if (typeof window === 'undefined') return '';

  const preferredKeys = [
    'coligo-token',
    'coligo-auth-token',
    'coligo-access-token',
    'coligo-user-token',
    'coligo-web-token',
    'access_token',
    'token',
  ];

  for (const key of preferredKeys) {
    const value = window.localStorage.getItem(key);

    if (value && value.includes('.')) {
      return normalizeToken(value);
    }

    if (value) {
      try {
        const parsed = JSON.parse(value) as {
          token?: string;
          accessToken?: string;
          access_token?: string;
          jwt?: string;
        };

        const token =
          parsed.token ?? parsed.accessToken ?? parsed.access_token ?? parsed.jwt;

        if (token) {
          return normalizeToken(token);
        }
      } catch {
        // No-JSON value ignored.
      }
    }
  }

  for (const key of Object.keys(window.localStorage)) {
    const value = window.localStorage.getItem(key);

    if (
      value &&
      /^[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+$/.test(value)
    ) {
      return normalizeToken(value);
    }
  }

  return '';
}

function getTicketIdFromUrl() {
  if (typeof window === 'undefined') return '';

  return new URL(window.location.href).searchParams.get('ticketId') ?? '';
}

async function fetchColigoJson<T>(
  path: string,
  token: string,
  options?: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: unknown;
  },
): Promise<T> {
  const headers: HeadersInit = {
    Authorization: `Bearer ${normalizeToken(token)}`,
  };

  if (options?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_URL}${path}`, {
    method: options?.method ?? 'GET',
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
    cache: 'no-store',
  });

  const raw = await response.text();

  let data: unknown = null;

  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    data = raw;
  }

  if (!response.ok) {
    const message =
      typeof data === 'object' && data !== null && 'message' in data
        ? Array.isArray((data as { message: unknown }).message)
          ? (data as { message: string[] }).message.join(', ')
          : String((data as { message: unknown }).message)
        : `Error API ${response.status}`;

    throw new Error(message);
  }

  return data as T;
}

function formatDate(value?: string | null, language: Language = 'fr') {
  if (!value) return '—';

  return new Intl.DateTimeFormat(language === 'en' ? 'en-CA' : 'fr-CA', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

function getStatusLabel(status: SupportTicketStatus, t: SupportT) {
  const labels: Record<SupportTicketStatus, string> = {
    open: t.statusOpen,
    in_progress: t.statusInProgress,
    resolved: t.statusResolved,
    closed: t.statusClosed,
  };

  return labels[status];
}

function getPriorityLabel(priority: SupportTicketPriority, t: SupportT) {
  const labels: Record<SupportTicketPriority, string> = {
    low: t.priorityLow,
    normal: t.priorityNormal,
    high: t.priorityHigh,
    urgent: t.priorityUrgent,
  };

  return labels[priority];
}

function getCategoryLabel(category: SupportTicketCategory, t: SupportT) {
  const labels: Record<SupportTicketCategory, string> = {
    booking: t.categoryBooking,
    payment: t.categoryPayment,
    dispute: t.categoryDispute,
    parcel: t.categoryParcel,
    trip: t.categoryTrip,
    account: t.categoryAccount,
    technical: t.categoryTechnical,
    other: t.categoryOther,
  };

  return labels[category];
}

function getStatusClass(status: SupportTicketStatus) {
  if (status === 'open') return 'support-status open';
  if (status === 'in_progress') return 'support-status progress';
  if (status === 'resolved') return 'support-status resolved';

  return 'support-status closed';
}

function getPriorityClass(priority: SupportTicketPriority) {
  if (priority === 'urgent') return 'support-priority urgent';
  if (priority === 'high') return 'support-priority high';
  if (priority === 'low') return 'support-priority low';

  return 'support-priority normal';
}

function getUserDisplayName(user?: SupportTicketUser, language: Language = 'fr') {
  const fallback = language === 'en' ? 'User' : 'Utilisateur';

  if (!user) return fallback;

  const fullName = `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim();

  return fullName || user.email || fallback;
}

function getTicketLastActivity(ticket: SupportTicket) {
  return ticket.lastMessageAt ?? ticket.updatedAt ?? ticket.createdAt;
}

function translateError(err: string, t: SupportT) {
  if (err === 'load_tickets_error') return t.errorLoadTickets;
  if (err === 'load_ticket_error') return t.errorLoadTicket;

  return err;
}

export default function SupportPage() {
  const { language } = useLanguage();
  const t = supportText[language];

  const [token, setToken] = useState('');
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(
    null,
  );
  const [reply, setReply] = useState('');
  const [search, setSearch] = useState('');

  const [statusFilter, setStatusFilter] = useState<'all' | SupportTicketStatus>(
    'all',
  );

  const [categoryFilter, setCategoryFilter] = useState<
    'all' | SupportTicketCategory
  >('all');

  const [loading, setLoading] = useState(false);
  const [replying, setReplying] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [newSubject, setNewSubject] = useState('');
  const [newCategory, setNewCategory] =
    useState<SupportTicketCategory>('other');
  const [newPriority, setNewPriority] =
    useState<SupportTicketPriority>('normal');
  const [newDescription, setNewDescription] = useState('');
  const [creating, setCreating] = useState(false);

  const autoOpenedTicketIdRef = useRef<string | null>(null);
  const detailRef = useRef<HTMLElement | null>(null);

  const stats = useMemo(() => {
    return {
      total: tickets.length,
      open: tickets.filter((ticket) => ticket.status === 'open').length,
      inProgress: tickets.filter((ticket) => ticket.status === 'in_progress')
        .length,
      resolved: tickets.filter((ticket) => ticket.status === 'resolved').length,
      urgent: tickets.filter((ticket) => ticket.priority === 'urgent').length,
    };
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const query = search.trim().toLowerCase();

    return tickets.filter((ticket) => {
        const matchesStatus =
          statusFilter === 'all' || ticket.status === statusFilter;

        const matchesCategory =
          categoryFilter === 'all' || ticket.category === categoryFilter;

        const searchable = [
          ticket.id,
          ticket.subject,
          ticket.description,
          ticket.status,
          ticket.priority,
          ticket.category,
          ticket.relatedBookingId,
          ticket.relatedParcelId,
          ticket.relatedTripId,
          ticket.relatedPaymentId,
          ticket.relatedDisputeId,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();

        const matchesSearch = !query || searchable.includes(query);

        return matchesStatus && matchesCategory && matchesSearch;
      });
    }, [tickets, search, statusFilter, categoryFilter]);

  const displayError = translateError(error, t);

  useEffect(() => {
    const savedToken = getSavedToken();

    setToken(savedToken);

    if (savedToken) {
      loadTickets(savedToken, true);
    }
  }, []);

  useEffect(() => {
    if (!selectedTicket) return;

    detailRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  }, [selectedTicket?.id]);

  async function loadTickets(tokenOverride?: string, shouldOpenUrlTicket = false) {
    const currentToken = tokenOverride ?? token;

    if (!currentToken) {
      setError(t.errorMustLogin);
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await fetchColigoJson<SupportTicket[]>(
        '/support-tickets/me',
        currentToken,
      );

      setTickets(response);

      const urlTicketId = getTicketIdFromUrl();

      if (
        shouldOpenUrlTicket &&
        urlTicketId &&
        autoOpenedTicketIdRef.current !== urlTicketId
      ) {
        autoOpenedTicketIdRef.current = urlTicketId;
        await selectTicket(urlTicketId, currentToken);
        return;
      }

      if (selectedTicket) {
        const stillExists = response.find(
          (ticket) => ticket.id === selectedTicket.id,
        );

        if (!stillExists) {
          setSelectedTicket(null);
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'load_tickets_error',
      );
    } finally {
      setLoading(false);
    }
  }

  async function selectTicket(ticketId: string, tokenOverride?: string) {
    const currentToken = tokenOverride ?? token;

    if (!currentToken) return;

    setError('');
    setSuccess('');

    try {
      const ticket = await fetchColigoJson<SupportTicket>(
        `/support-tickets/${ticketId}`,
        currentToken,
      );

      setSelectedTicket(ticket);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'load_ticket_error',
      );
    }
  }

  async function createTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!token || creating) return;

    const subject = newSubject.trim();
    const description = newDescription.trim();

    if (subject.length < 5) {
      setError(t.newTicketErrorSubject);
      return;
    }

    if (description.length < 20) {
      setError(t.newTicketErrorMessage);
      return;
    }

    setCreating(true);
    setError('');
    setSuccess('');

    try {
      const ticket = await fetchColigoJson<SupportTicket>(
        '/support-tickets',
        token,
        {
          method: 'POST',
          body: {
            subject,
            description,
            category: newCategory,
            priority: newPriority,
          },
        },
      );

      setNewSubject('');
      setNewDescription('');
      setNewCategory('other');
      setNewPriority('normal');

      await loadTickets();
      setSelectedTicket(ticket);
      setSuccess(t.newTicketSuccess);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.newTicketError);
    } finally {
      setCreating(false);
    }
  }

  async function replyToTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!token || !selectedTicket) return;

    if (!reply.trim()) {
      setError(t.errorEmptyMessage);
      return;
    }

    setReplying(true);
    setError('');
    setSuccess('');

    try {
      const updatedTicket = await fetchColigoJson<SupportTicket>(
        `/support-tickets/${selectedTicket.id}/messages`,
        token,
        {
          method: 'POST',
          body: {
            message: reply.trim(),
          },
        },
      );

      setSelectedTicket(updatedTicket);
      setReply('');
      setSuccess(t.successReply);

      await loadTickets(token);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t.errorReplyFailed,
      );
    } finally {
      setReplying(false);
    }
  }

  return (
    <main className="support-page">
      <section className="support-shell">
        <header className="support-navbar">
          <a href="/" className="support-brand">
            <span>C</span>
            <div>
              <strong>ColiGo</strong>
              <small>Support</small>
            </div>
          </a>

          <nav>
            <a href="/">{t.navHome}</a>
            <a href="/account">{t.navAccount}</a>
            <a href="/bookings">{t.navBookings}</a>
            <a href="/messages">{t.navMessages}</a>
            <a href="/wallet">{t.navWallet}</a>
          </nav>
        </header>

        <section className="support-hero">
          <div>
            <span>{t.heroEyebrow}</span>
            <h1>{t.heroTitle}</h1>
            <p>{t.heroDesc}</p>
          </div>

          <button type="button" onClick={() => loadTickets()}>
            {t.heroRefresh}
          </button>
        </section>

        {!token ? (
          <section className="support-alert warning">
            {t.alertMustLogin}
          </section>
        ) : null}

        {error ? <section className="support-alert error">{displayError}</section> : null}

        {success ? (
          <section className="support-alert success">{success}</section>
        ) : null}

        <section className="support-stats">
          <article>
            <span>{t.statTotal}</span>
            <strong>{stats.total}</strong>
            <small>{t.statTotalSub}</small>
          </article>

          <article>
            <span>{t.statOpen}</span>
            <strong>{stats.open}</strong>
            <small>{t.statOpenSub}</small>
          </article>

          <article>
            <span>{t.statInProgress}</span>
            <strong>{stats.inProgress}</strong>
            <small>{t.statInProgressSub}</small>
          </article>

          <article>
            <span>{t.statResolved}</span>
            <strong>{stats.resolved}</strong>
            <small>{t.statResolvedSub}</small>
          </article>

          <article>
            <span>{t.statUrgent}</span>
            <strong>{stats.urgent}</strong>
            <small>{t.statUrgentSub}</small>
          </article>
        </section>

        {token ? (
          <section className="support-new-card">
            <div className="support-new-head">
              <h2>{t.newTicketTitle}</h2>
              <p>{t.newTicketDesc}</p>
            </div>

            <form className="support-new-form" onSubmit={createTicket}>
              <label className="support-new-field">
                <span>{t.newTicketSubject}</span>
                <input
                  value={newSubject}
                  onChange={(event) => setNewSubject(event.target.value)}
                  placeholder={t.newTicketSubjectPlaceholder}
                  maxLength={160}
                  disabled={creating}
                />
              </label>

              <label className="support-new-field">
                <span>{t.newTicketCategory}</span>
                <select
                  value={newCategory}
                  onChange={(event) =>
                    setNewCategory(event.target.value as SupportTicketCategory)
                  }
                  disabled={creating}
                >
                  <option value="booking">{t.categoryBooking}</option>
                  <option value="payment">{t.categoryPayment}</option>
                  <option value="dispute">{t.categoryDispute}</option>
                  <option value="parcel">{t.categoryParcel}</option>
                  <option value="trip">{t.categoryTrip}</option>
                  <option value="account">{t.categoryAccount}</option>
                  <option value="technical">{t.categoryTechnical}</option>
                  <option value="other">{t.categoryOther}</option>
                </select>
              </label>

              <label className="support-new-field">
                <span>{t.newTicketPriority}</span>
                <select
                  value={newPriority}
                  onChange={(event) =>
                    setNewPriority(event.target.value as SupportTicketPriority)
                  }
                  disabled={creating}
                >
                  <option value="low">{t.priorityLow}</option>
                  <option value="normal">{t.priorityNormal}</option>
                  <option value="high">{t.priorityHigh}</option>
                  <option value="urgent">{t.priorityUrgent}</option>
                </select>
              </label>

              <label className="support-new-field full">
                <span>{t.newTicketMessage}</span>
                <textarea
                  value={newDescription}
                  onChange={(event) => setNewDescription(event.target.value)}
                  placeholder={t.newTicketMessagePlaceholder}
                  rows={5}
                  maxLength={4000}
                  disabled={creating}
                />
              </label>

              <div className="support-new-actions">
                <button type="submit" disabled={creating}>
                  {creating ? t.newTicketSending : t.newTicketSubmit}
                </button>
              </div>
            </form>
          </section>
        ) : null}

        <section className="support-layout">
          <aside className="support-list-card">
            <div className="support-list-header">
              <div>
                <h2>{t.listTitle}</h2>
                <p>{t.listDesc}</p>
              </div>

              <button
                type="button"
                onClick={() => loadTickets()}
                disabled={loading || !token}
              >
                {loading ? '...' : '↻'}
              </button>
            </div>

            <div className="support-filters">
                <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={t.searchPlaceholder}
                />

                <select
                    value={statusFilter}
                    onChange={(event) =>
                    setStatusFilter(event.target.value as 'all' | SupportTicketStatus)
                    }
                >
                    <option value="all">{t.filterAllStatuses}</option>
                    <option value="open">{t.statusOpen}</option>
                    <option value="in_progress">{t.statusInProgress}</option>
                    <option value="resolved">{t.statusResolved}</option>
                    <option value="closed">{t.statusClosed}</option>
                </select>

                <select
                    value={categoryFilter}
                    onChange={(event) =>
                    setCategoryFilter(event.target.value as 'all' | SupportTicketCategory)
                    }
                >
                    <option value="all">{t.filterAllCategories}</option>
                    <option value="booking">{t.categoryBooking}</option>
                    <option value="payment">{t.categoryPayment}</option>
                    <option value="dispute">{t.categoryDispute}</option>
                    <option value="parcel">{t.categoryParcel}</option>
                    <option value="trip">{t.categoryTrip}</option>
                    <option value="account">{t.categoryAccount}</option>
                    <option value="technical">{t.categoryTechnical}</option>
                    <option value="other">{t.categoryOther}</option>
                </select>
            </div>

            <div className="support-ticket-list">
              {loading ? (
                <p className="support-empty">{loading ? '...' : ''}</p>
              ) : null}

              {!loading && filteredTickets.length === 0 ? (
                <p className="support-empty">{t.emptyTickets}</p>
              ) : null}

              {!loading &&
                filteredTickets.map((ticket) => (
                  <button
                    key={ticket.id}
                    type="button"
                    className={
                      selectedTicket?.id === ticket.id
                        ? 'support-ticket-item active'
                        : 'support-ticket-item'
                    }
                    onClick={() => selectTicket(ticket.id)}
                  >
                    <div>
                      <span className={getStatusClass(ticket.status)}>
                        {getStatusLabel(ticket.status, t)}
                      </span>

                      <span className={getPriorityClass(ticket.priority)}>
                        {getPriorityLabel(ticket.priority, t)}
                      </span>
                    </div>

                    <strong>{ticket.subject}</strong>

                    <p>{ticket.description}</p>

                    <small>
                      {getCategoryLabel(ticket.category, t)} ·{' '}
                      {formatDate(getTicketLastActivity(ticket), language)}
                    </small>
                  </button>
                ))}
            </div>
          </aside>

          <section className="support-detail-card" ref={detailRef}>
            {selectedTicket ? (
              <div className="support-ticket-detail">
                <div className="support-detail-header">
                  <div>
                    <span>{getCategoryLabel(selectedTicket.category, t)}</span>
                    <h2>{selectedTicket.subject}</h2>
                    <p>{selectedTicket.description}</p>
                  </div>

                  <div className="support-detail-badges">
                    <span className={getStatusClass(selectedTicket.status)}>
                      {getStatusLabel(selectedTicket.status, t)}
                    </span>

                    <span className={getPriorityClass(selectedTicket.priority)}>
                      {getPriorityLabel(selectedTicket.priority, t)}
                    </span>
                  </div>
                </div>

                <div className="support-ticket-meta">
                  <div>
                    <span>{t.metaCreatedOn}</span>
                    <strong>{formatDate(selectedTicket.createdAt, language)}</strong>
                  </div>

                  <div>
                    <span>{t.metaLastActivity}</span>
                    <strong>
                      {formatDate(getTicketLastActivity(selectedTicket), language)}
                    </strong>
                  </div>

                  <div>
                    <span>{t.metaAssignedTo}</span>
                    <strong>
                      {selectedTicket.assignedAdmin
                        ? getUserDisplayName(selectedTicket.assignedAdmin, language)
                        : t.metaUnassigned}
                    </strong>
                  </div>
                </div>

                <div className="support-related-box">
                  <span>{t.relatedRefs}</span>

                  <div>
                    <strong>
                      Booking : {selectedTicket.relatedBookingId ?? '—'}
                    </strong>
                    <strong>Parcel : {selectedTicket.relatedParcelId ?? '—'}</strong>
                    <strong>Trip : {selectedTicket.relatedTripId ?? '—'}</strong>
                    <strong>
                      Payment : {selectedTicket.relatedPaymentId ?? '—'}
                    </strong>
                    <strong>Dispute : {selectedTicket.relatedDisputeId ?? '—'}</strong>
                  </div>
                </div>

                <div className="support-messages">
                  <h3>{t.conversationTitle}</h3>

                  {selectedTicket.messages?.length ? (
                    selectedTicket.messages.map((message) => (
                      <article
                        key={message.id}
                        className={
                          message.isAdmin
                            ? 'support-message admin'
                            : 'support-message user'
                        }
                      >
                        <div>
                          <strong>
                            {message.isAdmin
                              ? t.supportAgentName
                              : getUserDisplayName(message.sender, language)}
                          </strong>

                          <span>{formatDate(message.createdAt, language)}</span>
                        </div>

                        <p>{message.message}</p>
                      </article>
                    ))
                  ) : (
                    <p className="support-empty">{t.noMessages}</p>
                  )}
                </div>

                {selectedTicket.status === 'closed' ? (
                  <div className="support-alert warning">
                    {t.closedAlert}
                  </div>
                ) : (
                  <form className="support-reply-form" onSubmit={replyToTicket}>
                    <label>
                      {t.replyLabel}
                      <textarea
                        value={reply}
                        onChange={(event) => setReply(event.target.value)}
                        placeholder={t.replyPlaceholder}
                        rows={5}
                        maxLength={4000}
                      />
                    </label>

                    <button
                      type="submit"
                      className="support-primary-button"
                      disabled={replying || !reply.trim()}
                    >
                      {replying ? t.replySending : t.replySubmit}
                    </button>
                  </form>
                )}
              </div>
            ) : (
              <div className="support-empty-detail">
                <span>{t.emptyDetailEyebrow}</span>
                <h2>{t.emptyDetailTitle}</h2>
                <p>{t.emptyDetailDesc}</p>

                <a href="/bookings">{t.emptyDetailBack}</a>
              </div>
            )}
          </section>
        </section>
      </section>

      <style jsx>{`
        .support-page {
          background:
            radial-gradient(circle at top left, rgba(17, 181, 216, 0.2), transparent 36%),
            linear-gradient(135deg, #f4f9ff 0%, #eaf8fb 100%);
          color: #0f172a;
          min-height: 100vh;
          padding: 28px;
        }

        .support-shell {
          display: grid;
          gap: 18px;
          margin: 0 auto;
          max-width: 1180px;
        }

        .support-navbar {
          align-items: center;
          background: rgba(255, 255, 255, 0.92);
          border: 1px solid rgba(8, 126, 232, 0.14);
          border-radius: 24px;
          box-shadow: 0 18px 50px rgba(15, 23, 42, 0.08);
          display: flex;
          gap: 20px;
          justify-content: space-between;
          padding: 14px;
        }

        .support-brand {
          align-items: center;
          color: #0f172a;
          display: inline-flex;
          gap: 12px;
          text-decoration: none;
        }

        .support-brand span {
          align-items: center;
          background: linear-gradient(135deg, #0f6fd6, #11b5d8);
          border-radius: 14px;
          color: #ffffff;
          display: inline-flex;
          font-weight: 950;
          height: 44px;
          justify-content: center;
          width: 44px;
        }

        .support-brand strong {
          display: block;
          font-size: 1.2rem;
          font-weight: 1000;
          letter-spacing: -0.04em;
        }

        .support-brand small {
          color: #64748b;
          display: block;
          font-size: 0.78rem;
          font-weight: 800;
        }

        .support-navbar nav {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          justify-content: flex-end;
        }

        .support-navbar nav a {
          background: #f8fbff;
          border: 1px solid rgba(8, 126, 232, 0.12);
          border-radius: 999px;
          color: #0f315f;
          font-size: 0.86rem;
          font-weight: 900;
          padding: 11px 14px;
          text-decoration: none;
        }

        .support-hero {
          align-items: center;
          background:
            radial-gradient(circle at top right, rgba(255, 255, 255, 0.22), transparent 34%),
            linear-gradient(135deg, #0f6fd6 0%, #11b5d8 100%);
          border-radius: 30px;
          color: #ffffff;
          display: flex;
          gap: 20px;
          justify-content: space-between;
          min-height: 220px;
          padding: 30px;
        }

        .support-hero span {
          background: rgba(255, 255, 255, 0.16);
          border-radius: 999px;
          display: inline-flex;
          font-size: 0.75rem;
          font-weight: 950;
          letter-spacing: 0.05em;
          margin-bottom: 14px;
          padding: 8px 13px;
          text-transform: uppercase;
        }

        .support-hero h1 {
          font-size: clamp(2.6rem, 5vw, 4.8rem);
          font-weight: 1000;
          letter-spacing: -0.065em;
          line-height: 0.95;
          margin: 0 0 14px;
        }

        .support-hero p {
          font-size: 1rem;
          font-weight: 750;
          line-height: 1.65;
          margin: 0;
          max-width: 760px;
          opacity: 0.94;
        }

        .support-hero button,
        .support-primary-button,
        .support-empty-detail a {
          align-items: center;
          background: linear-gradient(135deg, #0f6fd6, #11b5d8);
          border: none;
          border-radius: 999px;
          color: #ffffff;
          cursor: pointer;
          display: inline-flex;
          font: inherit;
          font-weight: 950;
          justify-content: center;
          min-height: 48px;
          padding: 0 20px;
          text-decoration: none;
          white-space: nowrap;
        }

        .support-hero button {
          background: #ffffff;
          color: #075db5;
        }

        .support-alert {
          border-radius: 18px;
          font-weight: 850;
          padding: 14px 16px;
        }

        .support-alert.warning {
          background: #fef3c7;
          color: #92400e;
        }

        .support-alert.error {
          background: #fee2e2;
          color: #991b1b;
        }

        .support-alert.success {
          background: #dcfce7;
          color: #166534;
        }

        .support-new-card {
          background: #fff;
          border: 1px solid rgba(2, 132, 199, 0.16);
          border-radius: 20px;
          display: grid;
          gap: 16px;
          margin-bottom: 22px;
          padding: 24px;
        }

        .support-new-head h2 {
          color: #061a3a;
          font-size: 1.1rem;
          margin: 0 0 4px;
        }

        .support-new-head p {
          color: #5d7090;
          font-size: 0.86rem;
          margin: 0;
        }

        .support-new-form {
          display: grid;
          gap: 14px;
          grid-template-columns: repeat(3, minmax(0, 1fr));
        }

        .support-new-field {
          display: grid;
          gap: 6px;
        }

        .support-new-field.full {
          grid-column: 1 / -1;
        }

        .support-new-field span {
          color: #3d5a80;
          font-size: 0.78rem;
          font-weight: 700;
        }

        .support-new-field input,
        .support-new-field select,
        .support-new-field textarea {
          background: #f8fbff;
          border: 1px solid rgba(2, 132, 199, 0.18);
          border-radius: 12px;
          color: #061a3a;
          font: inherit;
          padding: 11px 13px;
          resize: vertical;
          width: 100%;
        }

        .support-new-field input:focus,
        .support-new-field select:focus,
        .support-new-field textarea:focus {
          border-color: rgba(2, 132, 199, 0.55);
          outline: none;
        }

        .support-new-actions {
          display: flex;
          grid-column: 1 / -1;
          justify-content: flex-end;
        }

        .support-new-actions button {
          background: linear-gradient(135deg, #0284c7, #0ea5e9);
          border: 0;
          border-radius: 999px;
          color: #fff;
          cursor: pointer;
          font-weight: 800;
          padding: 12px 22px;
        }

        .support-new-actions button:disabled {
          cursor: not-allowed;
          opacity: 0.6;
        }

        .support-stats {
          display: grid;
          gap: 14px;
          grid-template-columns: repeat(5, minmax(0, 1fr));
        }

        .support-stats article,
        .support-list-card,
        .support-detail-card {
          background: rgba(255, 255, 255, 0.94);
          border: 1px solid rgba(8, 126, 232, 0.12);
          border-radius: 24px;
          box-shadow: 0 18px 50px rgba(15, 23, 42, 0.07);
        }

        .support-stats article {
          display: grid;
          gap: 8px;
          padding: 18px;
        }

        .support-stats span {
          color: #64748b;
          font-size: 0.76rem;
          font-weight: 950;
          letter-spacing: 0.04em;
          text-transform: uppercase;
        }

        .support-stats strong {
          color: #001b44;
          font-size: 2rem;
          font-weight: 1000;
          letter-spacing: -0.06em;
        }

        .support-stats small {
          color: #5b6b86;
          font-weight: 750;
        }

        .support-layout {
          align-items: start;
          display: grid;
          gap: 18px;
          grid-template-columns: 390px minmax(0, 1fr);
        }

        .support-list-card,
        .support-detail-card {
          padding: 18px;
        }

        .support-list-header,
        .support-detail-header {
          align-items: flex-start;
          display: flex;
          gap: 14px;
          justify-content: space-between;
          margin-bottom: 16px;
        }

        .support-list-header h2,
        .support-detail-header h2,
        .support-empty-detail h2 {
          color: #0f172a;
          font-size: 1.45rem;
          font-weight: 1000;
          letter-spacing: -0.04em;
          margin: 0;
        }

        .support-list-header p,
        .support-detail-header p,
        .support-empty-detail p {
          color: #64748b;
          font-weight: 750;
          line-height: 1.55;
          margin: 6px 0 0;
        }

        .support-list-header button {
          background: #eef6ff;
          border: 1px solid rgba(8, 126, 232, 0.14);
          border-radius: 999px;
          color: #075db5;
          cursor: pointer;
          font: inherit;
          font-weight: 950;
          min-height: 42px;
          padding: 0 14px;
        }

        .support-filters {
          display: grid;
          gap: 10px;
          margin-bottom: 12px;
        }

        .support-filters input,
        .support-reply-form textarea {
          background: #ffffff;
          border: 1px solid rgba(8, 126, 232, 0.16);
          border-radius: 16px;
          color: #0f172a;
          font: inherit;
          font-weight: 750;
          outline: none;
          padding: 13px 14px;
          width: 100%;
        }

        .support-reply-form textarea {
          resize: vertical;
        }

        .support-ticket-list {
          display: grid;
          gap: 10px;
          max-height: 760px;
          overflow: auto;
          padding-right: 4px;
        }

        .support-ticket-item {
          background: #f8fbff;
          border: 1px solid rgba(8, 126, 232, 0.12);
          border-radius: 20px;
          color: #0f172a;
          cursor: pointer;
          display: grid;
          gap: 8px;
          padding: 14px;
          text-align: left;
          transition:
            background 0.18s ease,
            border-color 0.18s ease,
            transform 0.18s ease;
        }

        .support-ticket-item:hover,
        .support-ticket-item.active {
          background: #eef6ff;
          border-color: rgba(5, 184, 202, 0.3);
          transform: translateY(-1px);
        }

        .support-ticket-item div {
          display: flex;
          flex-wrap: wrap;
          gap: 7px;
        }

        .support-ticket-item strong {
          font-size: 1rem;
          font-weight: 1000;
        }

        .support-ticket-item p {
          color: #64748b;
          display: -webkit-box;
          font-size: 0.86rem;
          font-weight: 750;
          line-height: 1.45;
          margin: 0;
          overflow: hidden;
          -webkit-box-orient: vertical;
          -webkit-line-clamp: 2;
        }

        .support-ticket-item small {
          color: #5b6b86;
          font-weight: 800;
        }

        .support-status,
        .support-priority {
          border-radius: 999px;
          display: inline-flex;
          font-size: 0.68rem;
          font-weight: 950;
          letter-spacing: 0.04em;
          padding: 6px 9px;
          text-transform: uppercase;
        }

        .support-status.open {
          background: #dbeafe;
          color: #075db5;
        }

        .support-status.progress {
          background: #fef3c7;
          color: #92400e;
        }

        .support-status.resolved {
          background: #dcfce7;
          color: #166534;
        }

        .support-status.closed {
          background: #e2e8f0;
          color: #475569;
        }

        .support-priority.normal {
          background: #eef6ff;
          color: #075db5;
        }

        .support-priority.low {
          background: #ecfeff;
          color: #0f766e;
        }

        .support-priority.high {
          background: #ffedd5;
          color: #9a3412;
        }

        .support-priority.urgent {
          background: #fee2e2;
          color: #991b1b;
        }

        .support-empty {
          color: #64748b;
          font-weight: 800;
          line-height: 1.55;
          margin: 0;
          padding: 14px;
        }

        .support-empty-detail {
          align-content: center;
          display: grid;
          justify-items: start;
          min-height: 460px;
          padding: 20px;
        }

        .support-empty-detail span,
        .support-detail-header span {
          color: #075db5;
          display: inline-flex;
          font-size: 0.74rem;
          font-weight: 950;
          letter-spacing: 0.04em;
          margin-bottom: 8px;
          text-transform: uppercase;
        }

        .support-detail-badges {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          justify-content: flex-end;
        }

        .support-ticket-meta {
          display: grid;
          gap: 12px;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          margin-bottom: 14px;
        }

        .support-ticket-meta div,
        .support-related-box {
          background: #f8fbff;
          border: 1px solid rgba(8, 126, 232, 0.1);
          border-radius: 18px;
          padding: 14px;
        }

        .support-ticket-meta span,
        .support-related-box span {
          color: #64748b;
          display: block;
          font-size: 0.72rem;
          font-weight: 950;
          letter-spacing: 0.04em;
          margin-bottom: 6px;
          text-transform: uppercase;
        }

        .support-ticket-meta strong,
        .support-related-box strong {
          color: #0f172a;
          display: block;
          font-weight: 900;
          word-break: break-word;
        }

        .support-related-box {
          display: grid;
          gap: 8px;
          margin-bottom: 16px;
        }

        .support-related-box div {
          display: grid;
          gap: 6px;
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }

        .support-messages {
          display: grid;
          gap: 12px;
          margin-bottom: 18px;
        }

        .support-messages h3 {
          font-size: 1.1rem;
          font-weight: 1000;
          margin: 0;
        }

        .support-message {
          border-radius: 18px;
          display: grid;
          gap: 8px;
          padding: 14px;
        }

        .support-message.admin {
          background: #eef6ff;
          border: 1px solid rgba(8, 126, 232, 0.15);
        }

        .support-message.user {
          background: #f8fbff;
          border: 1px solid rgba(8, 126, 232, 0.1);
        }

        .support-message div {
          align-items: center;
          display: flex;
          gap: 8px;
          justify-content: space-between;
        }

        .support-message strong {
          color: #0f172a;
          font-weight: 1000;
        }

        .support-message span {
          color: #64748b;
          font-size: 0.78rem;
          font-weight: 800;
        }

        .support-message p {
          color: #0f172a;
          font-weight: 750;
          line-height: 1.6;
          margin: 0;
          white-space: pre-wrap;
        }

        .support-reply-form {
          display: grid;
          gap: 14px;
        }

        .support-reply-form label {
          color: #0f315f;
          display: grid;
          font-size: 0.82rem;
          font-weight: 950;
          gap: 7px;
        }

        .support-primary-button:disabled,
        .support-hero button:disabled,
        .support-list-header button:disabled {
          cursor: not-allowed;
          opacity: 0.6;
        }

        @media (max-width: 1050px) {
          .support-layout {
            grid-template-columns: 1fr;
          }

          .support-ticket-list {
            max-height: 420px;
          }
        }

        @media (max-width: 780px) {
          .support-page {
            padding: 14px;
          }

          .support-navbar,
          .support-hero,
          .support-list-header,
          .support-detail-header {
            align-items: flex-start;
            flex-direction: column;
          }

          .support-new-form {
            grid-template-columns: 1fr;
          }

          .support-stats {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .support-ticket-meta,
          .support-related-box div {
            grid-template-columns: 1fr;
          }

          .support-hero button,
          .support-primary-button,
          .support-empty-detail a {
            width: 100%;
          }
        }
      `}</style>
    </main>
  );
}
