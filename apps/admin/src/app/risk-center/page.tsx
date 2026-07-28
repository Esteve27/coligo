'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { AdminLayout } from '../../components/AdminLayout';
import {
  fetchAdminJson,
  formatDate,
  getSavedToken,
} from '../../lib/api';

type RiskLevel = 'low' | 'medium' | 'high' | 'critique';

type UserItem = {
  id: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  role?: string;
  country?: string;
  city?: string;
  trustScore?: number;
  trustLevel?: string;
  accountStatus?: string;
  isKycVerified?: boolean;
};

type RiskReason = {
  label: string;
  value: string | number;
  severity: RiskLevel;
};

type LatestSensitiveActivity = {
  type?: string;
  title?: string;
  description?: string;
  createdAt?: string;
  targetId?: string;
};

type LatestOuvertAiConversationAnalysis = {
  id: string;
  bookingId?: string;
  riskLevel?: string;
  riskScore?: number;
  detectedIntents?: string[];
  recommendedAction?: string;
  summary?: string;
  evidence?: string[];
  confidence?: number;
  createdAt?: string;
};

type RiskItem = {
  user: UserItem;
  riskScore: number;
  riskLevel: RiskLevel;
  riskLabel: string;
  reasons: RiskReason[];
  indicators: {
    sentReportedMessages: number;
    sentHiddenMessages: number;
    openLitiges: number;
    resolvedLitiges: number;
    disputedRéservations: number;
    refundedPaiements: number;
    sensitiveAuditLogs: number;
    openAiConversationAnalyses?: number;
    openAiConversationRiskScore?: number;
  };
  latestSensitiveActivity?: LatestSensitiveActivity | null;
  latestOuvertAiConversationAnalysis?: LatestOuvertAiConversationAnalysis | null;
};

type RiskCenterResponse = {
  generatedAt: string;
  summary: {
    totalUsers: number;
    low: number;
    medium: number;
    high: number;
    critique: number;
  };
  items: RiskItem[];
};

function getUserName(user: UserItem) {
  const fullName = `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim();

  return fullName || user.email || 'Utilisateur';
}

function getRoleLabel(role?: string) {
  const labels: Record<string, string> = {
    sender: 'Expéditeur',
    traveler: 'Voyageur',
    destinataire: 'Destinataire',
    admin: 'Admin',
  };

  return labels[role ?? ''] ?? role ?? 'Utilisateur';
}

function getStatutLabel(statut?: string) {
  const labels: Record<string, string> = {
    active: 'Actif',
    watchlist: 'Sous surveillance',
    restricted: 'Restreint',
    suspended: 'Suspendu',
    banned: 'Banni',
  };

  return labels[statut ?? 'active'] ?? statut ?? 'Actif';
}

function getRiskClass(level?: RiskLevel) {
  if (level === 'critique') return 'risk-level-badge critique';
  if (level === 'high') return 'risk-level-badge high';
  if (level === 'medium') return 'risk-level-badge medium';

  return 'risk-level-badge low';
}

function getSeverityClass(level?: RiskLevel) {
  if (level === 'critique') return 'risk-reason critique';
  if (level === 'high') return 'risk-reason high';
  if (level === 'medium') return 'risk-reason medium';

  return 'risk-reason low';
}

function getScoreRingStyle(score: number) {
  const safeScore = Math.max(0, Math.min(score, 100));

  return {
    background: `conic-gradient(#0ea5e9 ${safeScore * 3.6}deg, #e2e8f0 0deg)`,
  };
}

function getOuvertAiRiskClass(level?: string) {
  if (level === 'critique') return 'openai-risk-badge critique';
  if (level === 'high') return 'openai-risk-badge high';
  if (level === 'medium') return 'openai-risk-badge medium';

  return 'openai-risk-badge low';
}

function getOuvertAiRiskLabel(level?: string) {
  const labels: Record<string, string> = {
    low: 'Faible',
    medium: 'Moyen',
    high: 'Élevé',
    critique: 'Critique',
  };

  return labels[level ?? 'low'] ?? level ?? 'Faible';
}

function getOuvertAiRecommendationLabel(recommendation?: string) {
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

function formatPercent(value?: number) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '—';
  }

  return `${Math.round(value * 100)}%`;
}

function formatOuvertAiIntent(intent?: string) {
  const labels: Record<string, string> = {
    none: 'No',
    external_contact: 'Contact externe',
    payment_bypass: 'Paiement hors plateforme',
    platform_bypass: 'Contournement ColiTrip',
    prohibited_item: 'Objet interdit',
    fraud: 'Fraude',
    harassment: 'Langage agressif',
    pressure: 'Pression suspecte',
    coded_language: 'Langage codé',
    other: 'Autre',
  };

  return labels[intent ?? ''] ?? intent ?? '—';
}

function getLatestActivityLabel(activity?: LatestSensitiveActivity | null) {
  if (!activity) return 'Aucune activité sensible';

  const labels: Record<string, string> = {
    audit: 'Journal audit',
    message_report: 'Message signalé',
    dispute: 'Litige',
    openai_conversation_analysis: 'Analyse conversation OpenAI',
  };

  return labels[activity.type ?? ''] ?? activity.title ?? 'Activité sensible';
}

export default function RiskCenterPage() {
  const [token, setToken] = useState('');
  const [data, setData] = useState<RiskCenterResponse | null>(null);
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState('all');
  const [statutFilter, setStatutFilter] = useState('all');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const items = data?.items ?? [];

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();

    return items.filter((item) => {
      const matchesRisk =
        riskFilter === 'all' || item.riskLevel === riskFilter;

      const matchesStatut =
        statutFilter === 'all' ||
        (item.user.accountStatus ?? 'active') === statutFilter;

      const searchable = [
        item.user.firstName,
        item.user.lastName,
        item.user.email,
        item.user.role,
        item.user.country,
        item.user.city,
        item.user.id,
        item.riskLabel,
        item.latestSensitiveActivity?.title,
        item.latestSensitiveActivity?.description,
        item.latestOuvertAiConversationAnalysis?.summary,
        item.latestOuvertAiConversationAnalysis?.recommendedAction,
        item.latestOuvertAiConversationAnalysis?.riskLevel,
        item.latestOuvertAiConversationAnalysis?.bookingId,
        ...(item.latestOuvertAiConversationAnalysis?.detectedIntents ?? []),
        ...(item.latestOuvertAiConversationAnalysis?.evidence ?? []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      const matchesSearch = !query || searchable.includes(query);

      return matchesRisk && matchesStatut && matchesSearch;
    });
  }, [items, search, riskFilter, statutFilter]);

  useEffect(() => {
    const savedToken = getSavedToken();

    setToken(savedToken);

    if (savedToken) {
      loadRiskCenter(savedToken);
    }
  }, []);

  async function loadRiskCenter(tokenOverride?: string) {
    const currentToken = tokenOverride ?? token;

    if (!currentToken.trim()) {
      setError('Token admin manquant.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await fetchAdminJson<RiskCenterResponse>(
        '/admin/risk-center',
        currentToken,
      );

      setData(response);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de charger le centre de risques.',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AdminLayout
      title="Centre de risques"
      subtitle="Priorisez les comptes à examiner avant intervention humaine ou modération IA."
      requireAuth={false}
    >
      <section className="grid risk-stats-grid">
        <article className="card stat-card">
          <p className="stat-label">Utilisateurs</p>
          <strong className="stat-value">{data?.summary.totalUsers ?? 0}</strong>
          <span className="stat-helper">Comptes analysés</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Risque faible</p>
          <strong className="stat-value">{data?.summary.low ?? 0}</strong>
          <span className="stat-helper">Aucune alerte forte</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Risque moyen</p>
          <strong className="stat-value">{data?.summary.medium ?? 0}</strong>
          <span className="stat-helper">Surveillance légère</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Risque élevé</p>
          <strong className="stat-value">{data?.summary.high ?? 0}</strong>
          <span className="stat-helper">Analyse recommandée</span>
        </article>

        <article className="card stat-card">
          <p className="stat-label">Critique</p>
          <strong className="stat-value">{data?.summary.critique ?? 0}</strong>
          <span className="stat-helper">Action prioritaire</span>
        </article>
      </section>

      <section className="card table-card">
        <div className="table-toolbar">
          <div>
            <h2>Comptes à surveiller</h2>
            <p>
              Le score combine les signaux de modération, disputes,
              remboursements, journal d’audit et analyses OpenAI.
            </p>
          </div>

          <button
            type="button"
            className="btn secondary"
            disabled={loading}
            onClick={() => loadRiskCenter()}
          >
            {loading ? 'Chargement...' : 'Rafraîchir'}
          </button>
        </div>

        <div className="risk-filters">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Rechercher un nom, un e-mail, un pays, un ID ou un signal..."
          />

          <select
            value={riskFilter}
            onChange={(event) => setRiskFilter(event.target.value)}
          >
            <option value="all">Tous les risques</option>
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
            <option value="active">Actif</option>
            <option value="watchlist">Sous surveillance</option>
            <option value="restricted">Restreint</option>
            <option value="suspended">Suspendu</option>
            <option value="banned">Banni</option>
          </select>
        </div>

        {error ? <p className="error">{error}</p> : null}

        {loading ? (
          <p className="table-message">Chargement du centre de risques...</p>
        ) : null}

        {!loading && filteredItems.length === 0 ? (
          <p className="table-message">Aucun compte trouvé.</p>
        ) : null}

        {!loading && filteredItems.length > 0 ? (
          <div className="risk-user-list">
            {filteredItems.map((item) => {
              const latestOuvertAi = item.latestOuvertAiConversationAnalysis;

              return (
                <article className="risk-user-card" key={item.user.id}>
                  <div className="risk-user-header">
                    <div>
                      <span className={getRiskClass(item.riskLevel)}>
                        {item.riskLabel}
                      </span>

                      <h3>{getUserName(item.user)}</h3>

                      <p>{item.user.email ?? 'Email non disponible'}</p>
                    </div>

                    <div
                      className="risk-score-ring"
                      style={getScoreRingStyle(item.riskScore)}
                    >
                      <div>
                        <strong>{item.riskScore}</strong>
                        <span>/100</span>
                      </div>
                    </div>
                  </div>

                  <div className="risk-user-grid">
                    <div>
                      <span>Rôle</span>
                      <strong>{getRoleLabel(item.user.role)}</strong>
                    </div>

                    <div>
                      <span>Statut</span>
                      <strong>{getStatutLabel(item.user.accountStatus)}</strong>
                    </div>

                    <div>
                      <span>Confiance</span>
                      <strong>{item.user.trustScore ?? 50}/100</strong>
                    </div>

                    <div>
                      <span>KYC</span>
                      <strong>
                        {item.user.isKycVerified ? 'Vérifié' : 'Non vérifié'}
                      </strong>
                    </div>
                  </div>

                  <div className="risk-indicators-grid risk-indicators-grid-expanded">
                    <div>
                      <span>Messages signalés</span>
                      <strong>{item.indicators.sentReportedMessages}</strong>
                    </div>

                    <div>
                      <span>Messages masqués</span>
                      <strong>{item.indicators.sentHiddenMessages}</strong>
                    </div>

                    <div>
                      <span>Litiges ouverts</span>
                      <strong>{item.indicators.openLitiges}</strong>
                    </div>

                    <div>
                      <span>Réservations en litige</span>
                      <strong>{item.indicators.disputedRéservations}</strong>
                    </div>

                    <div>
                      <span>Remboursements</span>
                      <strong>{item.indicators.refundedPaiements}</strong>
                    </div>

                    <div>
                      <span>Audit sensible</span>
                      <strong>{item.indicators.sensitiveAuditLogs}</strong>
                    </div>

                    <div>
                      <span>Analyses OpenAI</span>
                      <strong>
                        {item.indicators.openAiConversationAnalyses ?? 0}
                      </strong>
                    </div>

                    <div>
                      <span>Risque OpenAI</span>
                      <strong>
                        {item.indicators.openAiConversationRiskScore ?? 0}/100
                      </strong>
                    </div>
                  </div>

                  <div className="risk-reasons">
                    <h4>Raisons du risque</h4>

                    {item.reasons.length === 0 ? (
                      <p>Aucune raison de risque détectée.</p>
                    ) : (
                      <div>
                        {item.reasons.map((reason) => (
                          <span
                            className={getSeverityClass(reason.severity)}
                            key={`${item.user.id}-${reason.label}-${reason.value}`}
                          >
                            {reason.label} : {reason.value}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {latestOuvertAi ? (
                    <div className="risk-openai-card">
                      <div className="risk-openai-header">
                        <div>
                          <span className="risk-openai-eyebrow">
                            Dernière analyse de conversation OpenAI
                          </span>

                          <h4>{latestOuvertAi.summary ?? 'Analyse disponible'}</h4>
                        </div>

                        <div className="risk-openai-score">
                          <strong>{latestOuvertAi.riskScore ?? 0}</strong>
                          <span>/100</span>
                        </div>
                      </div>

                      <div className="risk-openai-badges">
                        <span className={getOuvertAiRiskClass(latestOuvertAi.riskLevel)}>
                          Risque {getOuvertAiRiskLabel(latestOuvertAi.riskLevel)}
                        </span>

                        <span className="risk-openai-action-badge">
                          {getOuvertAiRecommendationLabel(
                            latestOuvertAi.recommendedAction,
                          )}
                        </span>
                      </div>

                      <div className="risk-openai-grid">
                        <div>
                          <span>Réservation</span>
                          <strong>{latestOuvertAi.bookingId ?? '—'}</strong>
                        </div>

                        <div>
                          <span>Confiance</span>
                          <strong>{formatPercent(latestOuvertAi.confidence)}</strong>
                        </div>

                        <div>
                          <span>Analysé le</span>
                          <strong>{formatDate(latestOuvertAi.createdAt)}</strong>
                        </div>
                      </div>

                      {latestOuvertAi.detectedIntents?.length ? (
                        <div className="risk-openai-intents">
                          <span>Intentions détectées</span>

                          <div>
                            {latestOuvertAi.detectedIntents.map((intent) => (
                              <strong key={`${latestOuvertAi.id}-${intent}`}>
                                {formatOuvertAiIntent(intent)}
                              </strong>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      {latestOuvertAi.evidence?.length ? (
                        <div className="risk-openai-evidence">
                          <span>Preuves détectées</span>

                          <ul>
                            {latestOuvertAi.evidence.map((evidence) => (
                              <li key={`${latestOuvertAi.id}-${evidence}`}>
                                {evidence}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="risk-latest-activity">
                    <div>
                      <span>Dernière activité sensible</span>
                      <strong>
                        {getLatestActivityLabel(item.latestSensitiveActivity)}
                      </strong>
                      <p>
                        {item.latestSensitiveActivity?.description ??
                          'Aucun signal récent.'}
                      </p>
                    </div>

                    <span>{formatDate(item.latestSensitiveActivity?.createdAt)}</span>
                  </div>

                  <div className="risk-user-actions">
                    <Link
                      href={`/account-moderation?userId=${item.user.id}`}
                      className="btn primary"
                    >
                      Modérer ce compte
                    </Link>

                    <Link href="/audit-logs" className="btn secondary">
                      Voir le journal d’audit
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        ) : null}
      </section>
    </AdminLayout>
  );
}