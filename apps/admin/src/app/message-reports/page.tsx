'use client';

import { useEffect, useMemo, useState } from 'react';
import { AdminConfirmAction, AdminConfirmModal } from '../../components/AdminConfirmModal';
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
};

type RéservationItem = {
  id?: string;
  status?: string;
  paymentStatus?: string;
};

type ReportedMessage = {
  id: string;
  bookingId?: string;
  senderId?: string;
  destinataireId?: string;
  content?: string;
  status?: string;
  moderationStatus?: string;
  isReported?: boolean;
  reportedById?: string;
  reportReason?: string;
  reportMessage?: string;
  reportedAt?: string;
  moderationNote?: string;
  moderatedAt?: string;
  aiFlagged?: boolean;
  aiRiskLevel?: string;
  aiRiskType?: string;
  aiRecommendation?: string;
  aiReason?: string;
  aiConfidence?: number;
  aiAnalysis?: Record<string, unknown>;
  aiAnalyzedAt?: string;
  createdAt?: string;
  booking?: RéservationItem;
  sender?: Person;
  destinataire?: Person;
  reportedBy?: Person;
  moderatedBy?: Person;
};

type ConversationAiAnalysis = {
  id: string;
  bookingId: string;
  suspiciousUserId?: string;
  provider?: string;
  model?: string;
  flagged?: boolean;
  latestMessageFlagged?: boolean;
  riskLevel?: string;
  riskScore?: number;
  detectedIntents?: string[];
  summary?: string;
  evidence?: string[];
  recommendedAction?: string;
  userFacingWarning?: string;
  adminReason?: string;
  confidence?: number;
  shouldNotifyAdmin?: boolean;
  shouldAutoRestreindre?: boolean;
  createdAt?: string;
  suspiciousUser?: Person;
};

type AdminNoteState = Record<string, string>;

const riskOrder: Record<string, number> = {
  critique: 4,
  high: 3,
  medium: 2,
  low: 1,
};

function getPersonName(person?: Person) {
  const fullName = `${person?.firstName ?? ''} ${person?.lastName ?? ''}`.trim();

  return fullName || person?.email || '—';
}

function getModerationLabel(statut?: string) {
  const labels: Record<string, string> = {
    clear: 'Clair',
    reported: 'Signalé',
    hidden: 'Masqué',
    resolved: 'Résolu',
  };

  return labels[statut ?? 'clear'] ?? statut ?? 'Clair';
}

function getModerationClass(statut?: string) {
  if (statut === 'hidden') return 'admin-message-statut danger';
  if (statut === 'reported') return 'admin-message-statut warning';
  if (statut === 'resolved') return 'admin-message-statut success';

  return 'admin-message-statut muted';
}

function getAiRiskLabel(level?: string) {
  const labels: Record<string, string> = {
    low: 'Faible',
    medium: 'Moyen',
    high: 'Élevé',
    critique: 'Critique',
  };

  return labels[level ?? 'low'] ?? level ?? 'Faible';
}

function getAiRiskClass(level?: string) {
  if (level === 'critique') return 'ai-risk-badge critique';
  if (level === 'high') return 'ai-risk-badge high';
  if (level === 'medium') return 'ai-risk-badge medium';

  return 'ai-risk-badge low';
}

function getAiRecommendationLabel(recommendation?: string) {
  const labels: Record<string, string> = {
    allow: 'Autoriser',
    watch: 'Surveiller',
    warn: 'Avertir',
    report: 'Signaler',
    hide: 'Masquer',
    restrict: 'Restreindre',
    suspend: 'Suspendre',
    ban: 'Bannir',
  };

  return labels[recommendation ?? 'watch'] ?? recommendation ?? 'Surveiller';
}

function getAiRecommendationClass(recommendation?: string) {
  if (recommendation === 'ban' || recommendation === 'suspend') {
    return 'ai-recommendation-badge danger';
  }

  if (recommendation === 'restrict' || recommendation === 'hide') {
    return 'ai-recommendation-badge high';
  }

  if (recommendation === 'report' || recommendation === 'warn') {
    return 'ai-recommendation-badge warning';
  }

  return 'ai-recommendation-badge muted';
}

function formatPercent(value?: number) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';

  return `${Math.round(value * 100)}%`;
}

function formatAiRiskType(value?: string) {
  if (!value) return 'Aucun type détecté';

  const labels: Record<string, string> = {
    external_contact: 'Contact externe',
    payment_bypass: 'Paiement hors plateforme',
    prohibited_item: 'Objet interdit',
    fraud: 'Fraude',
    harassment: 'Langage agressif',
    pressure: 'Pression suspecte',
  };

  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => labels[item] ?? item)
    .join(' · ');
}

function hasAiAnalysis(message: ReportedMessage) {
  return Boolean(
    message.aiFlagged ||
      message.aiRiskLevel ||
      message.aiRecommendation ||
      message.aiReason ||
      message.aiAnalyzedAt,
  );
}

function sortMessagesByPriority(messages: ReportedMessage[]) {
  return [...messages].sort((first, second) => {
    const firstRisk = riskOrder[first.aiRiskLevel ?? 'low'] ?? 0;
    const secondRisk = riskOrder[second.aiRiskLevel ?? 'low'] ?? 0;

    if (secondRisk !== firstRisk) return secondRisk - firstRisk;

    const firstDate = new Date(
      first.reportedAt ?? first.aiAnalyzedAt ?? first.createdAt ?? 0,
    ).getTime();

    const secondDate = new Date(
      second.reportedAt ?? second.aiAnalyzedAt ?? second.createdAt ?? 0,
    ).getTime();

    return secondDate - firstDate;
  });
}

function getPrimaryAiActionLabel(message: ReportedMessage) {
  const recommendation = message.aiRecommendation ?? 'watch';

  const labels: Record<string, string> = {
    allow: 'Résoudre selon l’IA',
    watch: 'Voir le compte',
    warn: 'Voir le compte',
    report: 'Relancer analyse IA',
    hide: 'Masquer selon l’IA',
    restrict: 'Restreindre selon l’IA',
    suspend: 'Suspendre selon l’IA',
    ban: 'Bannir selon l’IA',
  };

  return labels[recommendation] ?? 'Action recommandée IA';
}


function getPrimaryAiSelectedAction(message: ReportedMessage) {
  const recommendation = message.aiRecommendation ?? 'watch';

  const actions: Record<string, string> = {
    allow: 'message:resolve',
    watch: 'account:view',
    warn: 'account:view',
    report: 'message:reanalyze',
    hide: 'message:hide',
    restrict: 'account:restrict',
    suspend: 'account:suspend',
    ban: 'account:ban',
  };

  return actions[recommendation] ?? 'account:view';
}

function getPrimaryAiActionClass(message: ReportedMessage) {
  const recommendation = message.aiRecommendation ?? 'watch';

  if (recommendation === 'ban' || recommendation === 'suspend') {
    return 'btn ai-primary-action danger';
  }

  if (recommendation === 'restrict' || recommendation === 'hide') {
    return 'btn ai-primary-action warning';
  }

  if (recommendation === 'allow') {
    return 'btn ai-primary-action success';
  }

  return 'btn ai-primary-action primary';
}

export default function MessageReportsAdminPage() {
  const [token, setToken] = useState('');
  const [messages, setMessages] = useState<ReportedMessage[]>([]);
  const [adminNotes, setAdminNotes] = useState<AdminNoteState>({});
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState('all');
  const [statutFilter, setStatutFilter] = useState('all');
  const [loading, setLoading] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [confirmAction, setConfirmAction] = useState<AdminConfirmAction | null>(null);
  const [selectedActions, setSelectedActions] = useState<Record<string, string>>({});
  const [conversationAnalyses, setConversationAnalyses] = useState<
    Record<string, ConversationAiAnalysis>
  >({});

  const stats = useMemo(() => {
    return {
      total: messages.length,
      reported: messages.filter(
        (message) => message.moderationStatus === 'reported',
      ).length,
      hidden: messages.filter(
        (message) => message.moderationStatus === 'hidden',
      ).length,
      resolved: messages.filter(
        (message) => message.moderationStatus === 'resolved',
      ).length,
      aiFlagged: messages.filter((message) => message.aiFlagged).length,
      critique: messages.filter((message) => message.aiRiskLevel === 'critique')
        .length,
    };
  }, [messages]);

  const filteredMessages = useMemo(() => {
    const query = search.trim().toLowerCase();

    const filtered = messages.filter((message) => {
      const matchesRisk =
        riskFilter === 'all' || (message.aiRiskLevel ?? 'low') === riskFilter;

      const matchesStatut =
        statutFilter === 'all' ||
        (message.moderationStatus ?? 'clear') === statutFilter;

      const searchable = [
        message.id,
        message.bookingId,
        message.content,
        message.reportReason,
        message.reportMessage,
        message.aiRiskLevel,
        message.aiRiskType,
        message.aiRecommendation,
        message.aiReason,
        message.sender?.firstName,
        message.sender?.lastName,
        message.sender?.email,
        message.destinataire?.firstName,
        message.destinataire?.lastName,
        message.destinataire?.email,
        message.reportedBy?.firstName,
        message.reportedBy?.lastName,
        message.reportedBy?.email,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      const matchesSearch = !query || searchable.includes(query);

      return matchesRisk && matchesStatut && matchesSearch;
    });

    return sortMessagesByPriority(filtered);
  }, [messages, search, riskFilter, statutFilter]);

  useEffect(() => {
    const savedToken = getSavedToken();

    setToken(savedToken);

    if (savedToken) {
      loadReports(savedToken);
    }
  }, []);

  async function loadReports(tokenOverride?: string) {
    const currentToken = tokenOverride ?? token;

    if (!currentToken.trim()) {
      setError('Token admin manquant.');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const data = await fetchAdminJson<ReportedMessage[]>(
        '/messaging/reports',
        currentToken,
      );

      setMessages(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de charger les messages signalés.',
      );
    } finally {
      setLoading(false);
    }
  }

  function updateAdminNote(messageId: string, value: string) {
    setAdminNotes((current) => ({
      ...current,
      [messageId]: value,
    }));
  }

  async function analyzeMessage(message: ReportedMessage) {
    setActionLoadingId(message.id);
    setError('');
    setSuccess('');

    try {
      await fetchAdminJson(`/messaging/messages/${message.id}/analyze`, token, {
        method: 'PATCH',
      });

      setSuccess('Analyse IA relancée.');
      await loadReports();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de relancer l’analyse IA.',
      );
    } finally {
      setActionLoadingId('');
    }
  }

  async function analyzeConversationFromMessage(message: ReportedMessage) {
    if (!message.bookingId) {
      setError('Impossible d’analyser la conversation : réservation introuvable.');
      return;
    }

    setActionLoadingId(message.id);
    setError('');
    setSuccess('');

    try {
      const analysis = await fetchAdminJson<ConversationAiAnalysis>(
        `/messaging/bookings/${message.bookingId}/analyze-conversation`,
        token,
        {
          method: 'POST',
        },
      );

      setConversationAnalyses((current) => ({
        ...current,
        [message.bookingId as string]: analysis,
      }));

      setSuccess('Conversation analysée par OpenAI.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible d’analyser la conversation avec OpenAI.',
      );
    } finally {
      setActionLoadingId('');
    }
  }

  function moderateExpéditeurFromMessage(
    message: ReportedMessage,
    statut: 'restricted' | 'suspended' | 'banned',
  ) {
    if (!message.senderId) {
      setError('Impossible de retrouver l’expéditeur du message.');
      return;
    }

    const statutLabel =
      statut === 'restricted'
        ? 'restreindre'
        : statut === 'suspended'
          ? 'suspendre'
          : 'bannir';

    setConfirmAction({
      title: 'Confirmer la modération du compte',
      message: `Cette action va ${statutLabel} le compte de ${getPersonName(message.sender)}.`,
      details: `Message : ${message.id}\nRisque IA : ${message.aiRiskLevel ?? '—'}\nMotif : ${message.aiReason || message.reportReason || 'Action rapide depuis la modération des messages.'}`,
      confirmLabel: statut === 'banned' ? 'Bannir le compte' : 'Appliquer',
      variant: statut === 'banned' || statut === 'suspended' ? 'danger' : 'warning',
      onConfirm: () => performModerateExpéditeurFromMessage(message, statut, statutLabel),
    });
  }

  async function performModerateExpéditeurFromMessage(
    message: ReportedMessage,
    statut: 'restricted' | 'suspended' | 'banned',
    statutLabel: string,
  ) {
    setActionLoadingId(message.id);
    setError('');
    setSuccess('');

    try {
      await fetchAdminJson(`/users/${message.senderId}/moderation`, token, {
        method: 'PATCH',
        body: {
          status: statut,
          reason:
            message.aiReason ||
            message.reportReason ||
            'Action appliquée depuis la modération des messages.',
          adminNote: [
            `Action rapide depuis le message ${message.id}.`,
            message.aiRiskLevel ? `Risque IA : ${message.aiRiskLevel}.` : '',
            message.aiRecommendation
              ? `Recommandation IA : ${message.aiRecommendation}.`
              : '',
            message.aiRiskType ? `Type : ${message.aiRiskType}.` : '',
          ]
            .filter(Boolean)
            .join(' '),
        },
      });

      setSuccess(
        `Compte de ${getPersonName(message.sender)} mis à jour : ${statutLabel}.`,
      );

      await loadReports();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de modifier le statut du compte.',
      );
    } finally {
      setActionLoadingId('');
    }
  }

  async function applyPrimaryAiRecommendation(message: ReportedMessage) {
    const recommendation = message.aiRecommendation ?? 'watch';

    if (recommendation === 'ban') {
      moderateExpéditeurFromMessage(message, 'banned');
      return;
    }

    if (recommendation === 'suspend') {
      moderateExpéditeurFromMessage(message, 'suspended');
      return;
    }

    if (recommendation === 'restrict') {
      moderateExpéditeurFromMessage(message, 'restricted');
      return;
    }

    if (recommendation === 'hide') {
      archiveMessage(message);
      return;
    }

    if (recommendation === 'allow') {
      resolveReport(message);
      return;
    }

    if (recommendation === 'report') {
      await analyzeMessage(message);
      return;
    }

    if (!message.senderId) {
      setError('Impossible de retrouver l’expéditeur du message.');
      return;
    }

    window.location.href = `/account-moderation?userId=${message.senderId}`;
  }

  function archiveMessage(message: ReportedMessage) {
    setConfirmAction({
      title: 'Masquer le message',
      message: 'Ce message sera masqué pour les utilisateurs et le signalement sera traité.',
      details: `Message : ${message.id}\nExpéditeur : ${getPersonName(message.sender)}\nNote admin : ${adminNotes[message.id]?.trim() || 'Message masqué après signalement.'}`,
      confirmLabel: 'Masquer le message',
      variant: 'danger',
      onConfirm: () => performArchiveMessage(message),
    });
  }

  async function performArchiveMessage(message: ReportedMessage) {
    setActionLoadingId(message.id);
    setError('');
    setSuccess('');

    try {
      await fetchAdminJson(`/messaging/messages/${message.id}/archive`, token, {
        method: 'PATCH',
        body: {
          adminNote:
            adminNotes[message.id]?.trim() ||
            'Message masqué après signalement.',
        },
      });

      setSuccess('Message masqué.');
      await loadReports();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de masquer ce message.',
      );
    } finally {
      setActionLoadingId('');
    }
  }

  function resolveReport(message: ReportedMessage) {
    setConfirmAction({
      title: 'Résoudre le signalement',
      message: 'Le signalement sera clôturé sans masquer le message.',
      details: `Message : ${message.id}\nNote admin : ${adminNotes[message.id]?.trim() || 'Signalement vérifié sans masquage.'}`,
      confirmLabel: 'Résoudre',
      variant: 'success',
      onConfirm: () => performRésoudreReport(message),
    });
  }

  async function performRésoudreReport(message: ReportedMessage) {
    setActionLoadingId(message.id);
    setError('');
    setSuccess('');

    try {
      await fetchAdminJson(
        `/messaging/messages/${message.id}/resolve-report`,
        token,
        {
          method: 'PATCH',
          body: {
            adminNote:
              adminNotes[message.id]?.trim() ||
              'Signalement vérifié sans masquage.',
          },
        },
      );

      setSuccess('Signalement résolu.');
      await loadReports();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de résoudre ce signalement.',
      );
    } finally {
      setActionLoadingId('');
    }
  }


  function updateSelectedAction(messageId: string, value: string) {
    setSelectedActions((current) => ({
      ...current,
      [messageId]: value,
    }));
  }

  async function applySelectedModerationAction(message: ReportedMessage) {
    const action = selectedActions[message.id] || getPrimaryAiSelectedAction(message);

    if (!action) {
      setError('Sélectionne une action à appliquer.');
      return;
    }

    if (action.startsWith('account:') && !message.senderId) {
      setError('Impossible de retrouver l’expéditeur du message.');
      return;
    }

    if (action === 'account:view') {
      window.location.href = `/account-moderation?userId=${message.senderId}`;
      return;
    }

    if (action === 'account:restrict') {
      moderateExpéditeurFromMessage(message, 'restricted');
      return;
    }

    if (action === 'account:suspend') {
      moderateExpéditeurFromMessage(message, 'suspended');
      return;
    }

    if (action === 'account:ban') {
      moderateExpéditeurFromMessage(message, 'banned');
      return;
    }

    if (action === 'message:analyze-conversation') {
      await analyzeConversationFromMessage(message);
      return;
    }

    if (action === 'message:reanalyze') {
      await analyzeMessage(message);
      return;
    }

    if (action === 'message:hide') {
      archiveMessage(message);
      return;
    }

    if (action === 'message:resolve') {
      resolveReport(message);
      return;
    }

    setError('Action de modération non reconnue.');
  }

  return (
    <AdminLayout
      title="Modération des messages"
      subtitle="Analyse des messages signalés par les utilisateurs ou détectés par la pré-modération IA."
      requireAuth={false}
    >
      <section className="grid stats-grid">
        <article className="card stat-card">
          <p className="stat-label">Signalements</p>
          <strong className="stat-value">{stats.total}</strong>
          <span className="stat-helper">Messages signalés au total</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">À traiter</p>
          <strong className="stat-value">{stats.reported}</strong>
          <span className="stat-helper">Signalements actifs</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Détectés IA</p>
          <strong className="stat-value">{stats.aiFlagged}</strong>
          <span className="stat-helper">Pré-modération automatique</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Critiques</p>
          <strong className="stat-value">{stats.critique}</strong>
          <span className="stat-helper">Priorité haute</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Masqués</p>
          <strong className="stat-value">{stats.hidden}</strong>
          <span className="stat-helper">Messages archivés</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Résolus</p>
          <strong className="stat-value">{stats.resolved}</strong>
          <span className="stat-helper">Sans masquage</span>
        </article>
      </section>

      <section className="card table-card">
        <div className="table-toolbar">
          <div>
            <h2>Messages signalés</h2>
            <p>
              Examinez les messages signalés par les utilisateurs ou détectés par
              l’analyse IA.
            </p>
          </div>

          <button
            type="button"
            className="btn secondary"
            disabled={loading}
            onClick={() => loadReports()}
          >
            {loading ? 'Chargement...' : 'Rafraîchir'}
          </button>
        </div>

        <div className="admin-message-filters">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Rechercher un message, un utilisateur, un risque, une réservation..."
          />

          <select
            value={riskFilter}
            onChange={(event) => setRiskFilter(event.target.value)}
          >
            <option value="all">Tous les risques IA</option>
            <option value="critique">Critique</option>
            <option value="high">Élevé</option>
            <option value="medium">Moyen</option>
            <option value="low">Faible</option>
          </select>

          <select
            value={statutFilter}
            onChange={(event) => setStatutFilter(event.target.value)}
          >
            <option value="all">Tous les statuts</option>
            <option value="reported">Signalé</option>
            <option value="hidden">Masqué</option>
            <option value="resolved">Résolu</option>
            <option value="clear">Clair</option>
          </select>
        </div>

        {error ? <p className="error">{error}</p> : null}
        {success ? <p className="success-message">{success}</p> : null}

        {loading ? (
          <p className="table-message">Chargement des signalements...</p>
        ) : null}

        {!loading && filteredMessages.length === 0 ? (
          <p className="table-message">Aucun message signalé pour le moment.</p>
        ) : null}

        {!loading && filteredMessages.length > 0 ? (
          <div className="admin-message-report-list">
            {filteredMessages.map((message) => {
              const actionLoading = actionLoadingId === message.id;
              const messageHasAiAnalysis = hasAiAnalysis(message);

              return (
                <article className="admin-message-report-card" key={message.id}>
                  <div className="admin-message-report-header">
                    <div>
                      <span className={getModerationClass(message.moderationStatus)}>
                        {getModerationLabel(message.moderationStatus)}
                      </span>

                      {message.aiFlagged ? (
                        <span className="ai-source-badge">
                          Détecté par IA
                        </span>
                      ) : null}

                      <h3>{message.reportReason ?? 'Message signalé'}</h3>

                      <p>{message.reportMessage ?? 'Aucun détail fourni.'}</p>
                    </div>

                    <div className="admin-message-report-date">
                      <span>Signalé le</span>
                      <strong>{formatDate(message.reportedAt)}</strong>
                    </div>
                  </div>

                  <div className="admin-message-content-box">
                    <span>Message</span>
                    <p>{message.content ?? '—'}</p>
                  </div>

                  {messageHasAiAnalysis ? (
                    <div className="admin-ai-analysis-card">
                      <div className="admin-ai-analysis-header">
                        <div>
                          <span className="admin-ai-eyebrow">
                            Analyse IA
                          </span>

                          <h4>
                            {message.aiFlagged
                              ? 'Message suspect'
                              : 'Analyse disponible'}
                          </h4>
                        </div>

                        <div className="admin-ai-badges">
                          <span className={getAiRiskClass(message.aiRiskLevel)}>
                            Risque {getAiRiskLabel(message.aiRiskLevel)}
                          </span>

                          <span
                            className={getAiRecommendationClass(
                              message.aiRecommendation,
                            )}
                          >
                            {getAiRecommendationLabel(
                              message.aiRecommendation,
                            )}
                          </span>
                        </div>
                      </div>

                      <div className="admin-ai-grid">
                        <div>
                          <span>Type de risque</span>
                          <strong>{formatAiRiskType(message.aiRiskType)}</strong>
                        </div>

                        <div>
                          <span>Confiance IA</span>
                          <strong>{formatPercent(message.aiConfidence)}</strong>
                        </div>

                        <div>
                          <span>Analysé le</span>
                          <strong>{formatDate(message.aiAnalyzedAt)}</strong>
                        </div>
                      </div>

                      <div className="admin-ai-reason">
                        <span>Justification</span>
                        <p>{message.aiReason ?? 'Aucune justification IA.'}</p>
                      </div>
                    </div>
                  ) : (
                    <div className="admin-ai-empty-card">
                      <span>Analyse IA</span>
                      <p>Aucune analyse IA enregistrée pour ce message.</p>
                    </div>
                  )}

                  {message.bookingId && conversationAnalyses[message.bookingId] ? (
                    <div className="admin-conversation-ai-card">
                      <div className="admin-conversation-ai-header">
                        <div>
                          <span>Analyse conversation complète</span>
                          <h4>
                            Risque{' '}
                            {getAiRiskLabel(conversationAnalyses[message.bookingId].riskLevel)}
                          </h4>
                        </div>

                        <strong>
                          {conversationAnalyses[message.bookingId].riskScore ?? 0}/100
                        </strong>
                      </div>

                      <p>
                        {conversationAnalyses[message.bookingId].summary ??
                          'Aucun résumé disponible.'}
                      </p>

                      <div className="admin-conversation-ai-grid">
                        <div>
                          <span>Action recommandée</span>
                          <strong>
                            {getAiRecommendationLabel(
                              conversationAnalyses[message.bookingId].recommendedAction,
                            )}
                          </strong>
                        </div>

                        <div>
                          <span>Confiance</span>
                          <strong>
                            {formatPercent(conversationAnalyses[message.bookingId].confidence)}
                          </strong>
                        </div>

                        <div>
                          <span>Utilisateur suspect</span>
                          <strong>
                            {getPersonName(conversationAnalyses[message.bookingId].suspiciousUser)}
                          </strong>
                        </div>
                      </div>

                      {conversationAnalyses[message.bookingId].evidence?.length ? (
                        <div className="admin-conversation-ai-evidence">
                          <span>Preuves détectées</span>

                          <ul>
                            {conversationAnalyses[message.bookingId].evidence?.map((item) => (
                              <li key={item}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      ) : null}

                      <div className="admin-conversation-ai-reason">
                        <span>Raison admin</span>
                        <p>
                          {conversationAnalyses[message.bookingId].adminReason ??
                            'Aucune raison détaillée.'}
                        </p>
                      </div>
                    </div>
                  ) : null}

                  <div className="admin-message-report-grid">
                    <div>
                      <span>Réservation</span>
                      <strong>{message.bookingId ?? '—'}</strong>
                    </div>

                    <div>
                      <span>Expéditeur du message</span>
                      <strong>{getPersonName(message.sender)}</strong>
                    </div>

                    <div>
                      <span>Destinataire</span>
                      <strong>{getPersonName(message.destinataire)}</strong>
                    </div>

                    <div>
                      <span>Signalé par</span>
                      <strong>{getPersonName(message.reportedBy)}</strong>
                    </div>
                  </div>

                  <label className="admin-message-note">
                    Note admin
                    <textarea
                      value={adminNotes[message.id] ?? ''}
                      onChange={(event) =>
                        updateAdminNote(message.id, event.target.value)
                      }
                      placeholder="Note interne de modération..."
                    />
                  </label>

                  <div className="admin-message-actions-zone admin-message-actions-zone--compact">
                    <div className="admin-ai-recommendation-card">
                      <div>
                        <span>Action recommandée par l’IA</span>
                        <strong>{getPrimaryAiActionLabel(message)}</strong>
                        <p>
                          Cette recommandation est proposée à partir de l’analyse du signalement. Validez-la avec le menu ci-dessous avant d’appliquer une action.
                        </p>
                      </div>
                    </div>

                    <div className="admin-message-dropdown-card admin-message-dropdown-card--compact">
                      <div className="admin-message-dropdown-header">
                        <div>
                          <span>Actions de modération</span>
                          <strong>Choisir une action à appliquer</strong>
                        </div>
                        <p>
                          Les actions sensibles sont regroupées pour éviter les clics accidentels.
                        </p>
                      </div>

                      <div className="admin-message-dropdown-controls">
                        <select
                          value={selectedActions[message.id] ?? getPrimaryAiSelectedAction(message)}
                          onChange={(event) => updateSelectedAction(message.id, event.target.value)}
                          disabled={actionLoading}
                          aria-label="Action de modération"
                        >
                          <optgroup label="Compte utilisateur">
                            <option value="account:view">Voir le compte</option>
                            <option value="account:restrict">Restreindre le compte</option>
                            <option value="account:suspend">Suspendre le compte</option>
                            <option value="account:ban">Bannir le compte</option>
                          </optgroup>
                          <optgroup label="Message et analyse IA">
                            <option value="message:analyze-conversation">Analyser la conversation</option>
                            <option value="message:reanalyze">Relancer l’analyse IA</option>
                            <option value="message:hide">Masquer le message</option>
                            <option value="message:resolve">Résoudre le signalement</option>
                          </optgroup>
                        </select>

                        <button
                          type="button"
                          className="admin-message-dropdown-apply"
                          disabled={actionLoading}
                          onClick={() => applySelectedModerationAction(message)}
                        >
                          {actionLoading ? 'Traitement...' : 'Appliquer'}
                        </button>
                      </div>
                    </div>
                  </div>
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