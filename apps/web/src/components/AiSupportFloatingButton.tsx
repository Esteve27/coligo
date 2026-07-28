'use client';

import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useLanguage } from '../lib/useLanguage';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

const INITIAL_GREETING_KEY = '__initial_greeting__';

type ChatMessage = {
  role: 'user' | 'assistant';
  content: string;
};

type CreatedSupportTicket = {
  id: string;
  status: string;
  category: string;
  priority: string;
  subject: string;
};

type SupportResponse = {
  provider: 'openai';
  model: string;
  reply: string;
  createdAt: string;
  supportTicket?: CreatedSupportTicket | null;
};

type PageContext = {
  page: string;
  url: string;
  title: string;
  routeGroup: string;
  bookingId?: string;
  tripId?: string;
  parcelId?: string;
  paymentId?: string;
  disputeId?: string;
  visibleTextSummary: string;
  visibleButtons: string[];
  visibleHeadings: string[];
  detectedIds: string[];
};

const floatingText = {
  fr: {
    title: 'Assistant support',
    subtitle: 'Posez votre question, je vous guide.',
    context: 'Contexte',
    loginRequired: "Vous devez être connecté pour utiliser l'assistance.",
    initialGreeting:
      "Bonjour, je suis l'assistant support ColiTrip. Je peux vous aider avec vos colis, trajets, réservations, paiements, litiges et règles de sécurité.",
    fallbackError:
      'Je ne peux pas répondre pour le moment. Vérifiez que vous êtes connecté, puis réessayez.',
    connectionError: "Impossible de contacter l'assistance ColiTrip.",
    you: 'Vous',
    answering: 'Réponse en cours...',
    ticketCreated: 'Ticket support créé',
    viewTicket: 'Voir mon ticket',
    placeholder: 'Écrivez votre question...',
    send: 'Envoyer',
    contextLabels: {
      home: 'Accueil',
      account: 'Mon espace',
      bookings: 'Réservations',
      messages: 'Messages',
      trips: 'Trajets',
      parcels: 'Colis',
      wallet: 'Wallet',
      disputes: 'Litiges',
      support: 'Support',
      'ai-support': 'Assistance',
      unknown: 'Page actuelle',
    } as Record<string, string>,
  },
  en: {
    title: 'Support assistant',
    subtitle: 'Ask your question, I will guide you.',
    context: 'Context',
    loginRequired: 'You must be logged in to use support assistance.',
    initialGreeting:
      'Hello, I am the ColiTrip support assistant. I can help you with parcels, trips, bookings, payments, disputes and safety rules.',
    fallbackError:
      'I cannot answer right now. Make sure you are logged in, then try again.',
    connectionError: 'Unable to contact ColiTrip assistance.',
    you: 'You',
    answering: 'Answering...',
    ticketCreated: 'Support ticket created',
    viewTicket: 'View my ticket',
    placeholder: 'Write your question...',
    send: 'Send',
    contextLabels: {
      home: 'Home',
      account: 'My space',
      bookings: 'Bookings',
      messages: 'Messages',
      trips: 'Trips',
      parcels: 'Parcels',
      wallet: 'Wallet',
      disputes: 'Disputes',
      support: 'Support',
      'ai-support': 'Assistance',
      unknown: 'Current page',
    } as Record<string, string>,
  },
};

type FloatingT = (typeof floatingText)['fr'];

function normalizeToken(token: string) {
  return token.replace(/^Bearer\s+/i, '').trim();
}

function findTokenInStorage() {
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

function extractUuid(value: string) {
  const match = value.match(
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i,
  );

  return match?.[0];
}

function extractAllUuids(value: string) {
  const matches = value.match(
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,
  );

  return Array.from(new Set(matches ?? [])).slice(0, 12);
}

function resolveRouteGroup(pathname: string) {
  if (pathname === '/') return 'home';
  if (pathname.startsWith('/account')) return 'account';
  if (pathname.startsWith('/bookings')) return 'bookings';
  if (pathname.startsWith('/messages')) return 'messages';
  if (pathname.startsWith('/trips')) return 'trips';
  if (pathname.startsWith('/parcels')) return 'parcels';
  if (pathname.startsWith('/wallet')) return 'wallet';
  if (pathname.startsWith('/disputes')) return 'disputes';
  if (pathname.startsWith('/support')) return 'support';
  if (pathname.startsWith('/ai-support')) return 'ai-support';

  return 'unknown';
}

function cleanText(value: string) {
  return value.replace(/\s+/g, ' ').trim();
}

function collectVisibleHeadings() {
  if (typeof document === 'undefined') return [];

  const headings = Array.from(
    document.querySelectorAll('h1, h2, h3, [aria-label]'),
  )
    .map((element) => {
      const text =
        element.textContent?.trim() ||
        element.getAttribute('aria-label')?.trim() ||
        '';

      return cleanText(text);
    })
    .filter(Boolean);

  return Array.from(new Set(headings)).slice(0, 12);
}

function collectVisibleButtons() {
  if (typeof document === 'undefined') return [];

  const buttons = Array.from(
    document.querySelectorAll('button, a, [role="button"]'),
  )
    .map((element) => cleanText(element.textContent ?? ''))
    .filter((text) => text.length >= 2 && text.length <= 80);

  return Array.from(new Set(buttons)).slice(0, 20);
}

function collectVisibleTextSummary() {
  if (typeof document === 'undefined') return '';

  const main =
    document.querySelector('main') ??
    document.querySelector('#__next') ??
    document.body;

  const text = cleanText(main?.textContent ?? '');

  return text.slice(0, 3500);
}

function buildPageContext(): PageContext {
  if (typeof window === 'undefined') {
    return {
      page: '',
      url: '',
      title: '',
      routeGroup: 'unknown',
      visibleTextSummary: '',
      visibleButtons: [],
      visibleHeadings: [],
      detectedIds: [],
    };
  }

  const url = new URL(window.location.href);
  const pathname = url.pathname;
  const search = url.searchParams;

  const queryBookingId = search.get('bookingId') ?? undefined;
  const queryTripId = search.get('tripId') ?? undefined;
  const queryParcelId = search.get('parcelId') ?? undefined;
  const queryPaymentId = search.get('paymentId') ?? undefined;
  const queryDisputeId = search.get('disputeId') ?? undefined;
  const pathUuid = extractUuid(pathname);

  const routeGroup = resolveRouteGroup(pathname);
  const visibleTextSummary = collectVisibleTextSummary();
  const visibleHeadings = collectVisibleHeadings();
  const visibleButtons = collectVisibleButtons();

  return {
    page: pathname,
    url: window.location.href,
    title: document.title,
    routeGroup,
    bookingId:
      queryBookingId ??
      (routeGroup === 'bookings' || routeGroup === 'messages'
        ? pathUuid
        : undefined),
    tripId: queryTripId ?? (routeGroup === 'trips' ? pathUuid : undefined),
    parcelId:
      queryParcelId ?? (routeGroup === 'parcels' ? pathUuid : undefined),
    paymentId:
      queryPaymentId ?? (routeGroup === 'wallet' ? pathUuid : undefined),
    disputeId:
      queryDisputeId ?? (routeGroup === 'disputes' ? pathUuid : undefined),
    visibleTextSummary,
    visibleButtons,
    visibleHeadings,
    detectedIds: extractAllUuids(`${pathname} ${visibleTextSummary}`),
  };
}

function getContextLabel(context: PageContext, t: FloatingT) {
  return t.contextLabels[context.routeGroup] ?? t.contextLabels['unknown'];
}

function getTicketStatusLabel(status: string) {
  const labels: Record<string, string> = {
    open: 'Open',
    in_progress: 'In progress',
    resolved: 'Resolved',
    closed: 'Closed',
  };

  return labels[status] ?? status;
}

function getTicketCategoryLabel(category: string) {
  const labels: Record<string, string> = {
    booking: 'Booking',
    payment: 'Payment',
    dispute: 'Dispute',
    parcel: 'Parcel',
    trip: 'Trip',
    account: 'Account',
    technical: 'Technical',
    other: 'Other',
  };

  return labels[category] ?? category;
}

export function AiSupportFloatingButton() {
  const { language } = useLanguage();
  const t = floatingText[language];

  const [isOpen, setIsOpen] = useState(false);
  const [token, setToken] = useState('');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [createdSupportTicket, setCreatedSupportTicket] =
    useState<CreatedSupportTicket | null>(null);
  const [pageContext, setPageContext] = useState<PageContext>({
    page: '',
    url: '',
    title: '',
    routeGroup: 'unknown',
    visibleTextSummary: '',
    visibleButtons: [],
    visibleHeadings: [],
    detectedIds: [],
  });
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content: INITIAL_GREETING_KEY,
    },
  ]);

  const bottomRef = useRef<HTMLDivElement | null>(null);

  const canSend = useMemo(() => {
    return Boolean(input.trim()) && Boolean(token.trim()) && !loading;
  }, [input, token, loading]);

  useEffect(() => {
    setToken(findTokenInStorage());
    setPageContext(buildPageContext());
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    setPageContext(buildPageContext());

    bottomRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'end',
    });
  }, [messages, loading, isOpen, createdSupportTicket]);

  function toggleChat() {
    setIsOpen((current) => !current);
    setPageContext(buildPageContext());

    if (!token) {
      setToken(findTokenInStorage());
    }
  }

  function goToCreatedTicket() {
    if (!createdSupportTicket) {
      window.location.href = '/support';
      return;
    }

    window.location.href = `/support?ticketId=${createdSupportTicket.id}`;
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const message = input.trim();

    if (!message || !token.trim()) return;

    const currentContext = buildPageContext();

    setPageContext(currentContext);

    const nextMessages: ChatMessage[] = [
      ...messages,
      {
        role: 'user',
        content: message,
      },
    ];

    setMessages(nextMessages);
    setInput('');
    setLoading(true);
    setError('');

    try {
      const response = await fetch(`${API_URL}/ai/support-chat`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${normalizeToken(token)}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message,
          conversation: nextMessages.slice(-16),
          context: currentContext,
        }),
      });

      const raw = await response.text();
      const data = raw ? JSON.parse(raw) : null;

      if (!response.ok) {
        const apiMessage =
          data && typeof data === 'object' && 'message' in data
            ? String(data.message)
            : t.connectionError;

        throw new Error(apiMessage);
      }

      const supportResponse = data as SupportResponse;

      if (supportResponse.supportTicket) {
        setCreatedSupportTicket(supportResponse.supportTicket);
      }

      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          content: supportResponse.reply,
        },
      ]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t.connectionError,
      );

      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          content: t.fallbackError,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {isOpen ? (
        <section className="coligo-assistance-widget">
          <header className="coligo-assistance-widget-header">
            <div>
              <span>ColiTrip Assistance</span>
              <strong>{t.title}</strong>
              <p>{t.subtitle}</p>
            </div>

            <button
              type="button"
              onClick={toggleChat}
              aria-label="Close ColiTrip Assistance"
            >
              ×
            </button>
          </header>

          <div className="coligo-assistance-context">
            <span>{t.context}</span>
            <strong>{getContextLabel(pageContext, t)}</strong>
          </div>

          {!token ? (
            <div className="coligo-assistance-widget-warning">
              {t.loginRequired}
            </div>
          ) : null}

          {error ? (
            <div className="coligo-assistance-widget-error">{error}</div>
          ) : null}

          <div className="coligo-assistance-widget-messages">
            {messages.map((message, index) => (
              <article
                className={
                  message.role === 'user'
                    ? 'coligo-assistance-widget-message user'
                    : 'coligo-assistance-widget-message assistant'
                }
                key={`${message.role}-${index}`}
              >
                <strong>
                  {message.role === 'user' ? t.you : 'ColiTrip Assistance'}
                </strong>

                <p>
                  {message.content === INITIAL_GREETING_KEY
                    ? t.initialGreeting
                    : message.content}
                </p>
              </article>
            ))}

            {loading ? (
              <article className="coligo-assistance-widget-message assistant">
                <strong>ColiTrip Assistance</strong>

                <p className="coligo-assistance-widget-loading">
                  <span>
                    <i />
                    <i />
                    <i />
                  </span>
                  {t.answering}
                </p>
              </article>
            ) : null}

            <div ref={bottomRef} />
          </div>

          {createdSupportTicket ? (
            <div className="coligo-assistance-ticket-card">
              <div>
                <span>{t.ticketCreated}</span>
                <strong>{createdSupportTicket.subject}</strong>
                <p>
                  {getTicketCategoryLabel(createdSupportTicket.category)} ·{' '}
                  {getTicketStatusLabel(createdSupportTicket.status)}
                </p>
              </div>

              <button type="button" onClick={goToCreatedTicket}>
                {t.viewTicket}
              </button>
            </div>
          ) : null}

          <form className="coligo-assistance-widget-form" onSubmit={sendMessage}>
            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={t.placeholder}
              rows={2}
            />

            <button type="submit" disabled={!canSend}>
              {t.send}
            </button>
          </form>
        </section>
      ) : null}

      <button
        type="button"
        className={
          isOpen
            ? 'coligo-assistance-floating-button active'
            : 'coligo-assistance-floating-button'
        }
        onClick={toggleChat}
        aria-label="Open ColiTrip Assistance"
        title="ColiTrip Assistance"
      >
        <span className="coligo-assistance-floating-icon">
          <span />
          <span />
          <span />
        </span>

        <span className="coligo-assistance-floating-text">Assistance</span>
      </button>

      <style jsx global>{`
        .coligo-assistance-floating-button {
          align-items: center;
          background: linear-gradient(135deg, #0f6fd6 0%, #11b5d8 100%);
          border: 1px solid rgba(255, 255, 255, 0.65);
          border-radius: 999px;
          bottom: 72px;
          box-shadow:
            0 22px 55px rgba(15, 111, 214, 0.35),
            0 10px 25px rgba(17, 181, 216, 0.28);
          color: #ffffff;
          cursor: pointer;
          display: inline-flex;
          gap: 12px;
          height: 60px;
          justify-content: center;
          min-width: 60px;
          padding: 0 18px;
          position: fixed;
          right: 24px;
          text-decoration: none;
          transform: translateZ(0);
          transition:
            transform 0.2s ease,
            box-shadow 0.2s ease,
            background 0.2s ease;
          z-index: 2147483647;
        }

        .coligo-assistance-floating-button:hover {
          box-shadow:
            0 28px 70px rgba(15, 111, 214, 0.42),
            0 14px 34px rgba(17, 181, 216, 0.34);
          transform: translateY(-3px);
        }

        .coligo-assistance-floating-button.active {
          background: linear-gradient(135deg, #0f172a 0%, #163b73 100%);
        }

        .coligo-assistance-floating-icon {
          align-items: center;
          background: rgba(255, 255, 255, 0.18);
          border-radius: 50%;
          display: inline-flex;
          gap: 5px;
          height: 38px;
          justify-content: center;
          min-width: 38px;
          position: relative;
        }

        .coligo-assistance-floating-icon::after {
          background: rgba(255, 255, 255, 0.2);
          border-radius: 0 0 0 12px;
          bottom: -2px;
          content: '';
          height: 13px;
          left: 5px;
          position: absolute;
          transform: rotate(-20deg);
          width: 15px;
        }

        .coligo-assistance-floating-icon span {
          background: #ffffff;
          border-radius: 50%;
          display: block;
          height: 6px;
          position: relative;
          width: 6px;
          z-index: 1;
        }

        .coligo-assistance-floating-text {
          color: #ffffff;
          display: inline-flex;
          font-size: 0.92rem;
          font-weight: 950;
          letter-spacing: -0.01em;
          white-space: nowrap;
        }

        .coligo-assistance-widget {
          background: rgba(255, 255, 255, 0.97);
          border: 1px solid rgba(8, 126, 232, 0.16);
          border-radius: 26px;
          bottom: 142px;
          box-shadow: 0 30px 90px rgba(15, 23, 42, 0.24);
          display: flex;
          flex-direction: column;
          gap: 10px;
          height: min(590px, calc(100vh - 128px));
          overflow: hidden;
          padding: 12px;
          position: fixed;
          right: 24px;
          width: min(390px, calc(100vw - 28px));
          z-index: 2147483646;
        }

        .coligo-assistance-widget-header {
          align-items: center;
          background:
            radial-gradient(circle at top right, rgba(255, 255, 255, 0.2), transparent 34%),
            linear-gradient(135deg, #0f6fd6 0%, #11b5d8 100%);
          border-radius: 21px;
          color: #ffffff;
          display: flex;
          flex: 0 0 auto;
          justify-content: space-between;
          min-height: 104px;
          padding: 16px;
        }

        .coligo-assistance-widget-header span {
          background: rgba(255, 255, 255, 0.16);
          border-radius: 999px;
          display: inline-flex;
          font-size: 0.66rem;
          font-weight: 950;
          letter-spacing: 0.05em;
          margin-bottom: 7px;
          padding: 6px 10px;
          text-transform: uppercase;
        }

        .coligo-assistance-widget-header strong {
          display: block;
          font-size: 1.1rem;
          font-weight: 1000;
          letter-spacing: -0.04em;
          line-height: 1.05;
        }

        .coligo-assistance-widget-header p {
          font-size: 0.78rem;
          font-weight: 800;
          line-height: 1.35;
          margin: 6px 0 0;
          opacity: 0.9;
        }

        .coligo-assistance-widget-header button {
          align-items: center;
          background: rgba(255, 255, 255, 0.16);
          border: 1px solid rgba(255, 255, 255, 0.24);
          border-radius: 50%;
          color: #ffffff;
          cursor: pointer;
          display: inline-flex;
          font-size: 1.4rem;
          font-weight: 800;
          height: 38px;
          justify-content: center;
          line-height: 1;
          min-width: 38px;
        }

        .coligo-assistance-context {
          align-items: center;
          background: #f4f9ff;
          border: 1px solid rgba(8, 126, 232, 0.1);
          border-radius: 16px;
          display: flex;
          flex: 0 0 auto;
          justify-content: space-between;
          padding: 10px 12px;
        }

        .coligo-assistance-context span {
          color: #64748b;
          font-size: 0.68rem;
          font-weight: 950;
          letter-spacing: 0.04em;
          text-transform: uppercase;
        }

        .coligo-assistance-context strong {
          color: #075db5;
          font-size: 0.78rem;
          font-weight: 950;
        }

        .coligo-assistance-widget-warning,
        .coligo-assistance-widget-error {
          border-radius: 14px;
          flex: 0 0 auto;
          font-size: 0.82rem;
          font-weight: 850;
          padding: 10px 12px;
        }

        .coligo-assistance-widget-warning {
          background: #fef3c7;
          color: #92400e;
        }

        .coligo-assistance-widget-error {
          background: #fee2e2;
          color: #991b1b;
        }

        .coligo-assistance-widget-messages {
          align-content: flex-start;
          background: #f8fbff;
          border: 1px solid rgba(8, 126, 232, 0.1);
          border-radius: 20px;
          display: grid;
          flex: 1 1 auto;
          gap: 10px;
          min-height: 0;
          overflow-y: auto;
          padding: 12px;
        }

        .coligo-assistance-widget-message {
          border-radius: 17px;
          display: grid;
          gap: 6px;
          max-width: 90%;
          padding: 11px 13px;
        }

        .coligo-assistance-widget-message strong {
          font-size: 0.66rem;
          font-weight: 950;
          letter-spacing: 0.04em;
          text-transform: uppercase;
        }

        .coligo-assistance-widget-message p {
          font-size: 0.86rem;
          font-weight: 750;
          line-height: 1.52;
          margin: 0;
          white-space: pre-wrap;
        }

        .coligo-assistance-widget-message.assistant {
          background: #ffffff;
          border: 1px solid rgba(8, 126, 232, 0.12);
          color: #0f172a;
          justify-self: start;
        }

        .coligo-assistance-widget-message.assistant strong {
          color: #075db5;
        }

        .coligo-assistance-widget-message.user {
          background: linear-gradient(135deg, #0f6fd6, #11b5d8);
          color: #ffffff;
          justify-self: end;
        }

        .coligo-assistance-widget-loading {
          align-items: center;
          display: inline-flex;
          gap: 9px;
        }

        .coligo-assistance-widget-loading span {
          align-items: center;
          display: inline-flex;
          gap: 4px;
        }

        .coligo-assistance-widget-loading i {
          animation: coligoWidgetPulse 1s infinite ease-in-out;
          background: #0f6fd6;
          border-radius: 50%;
          display: block;
          height: 6px;
          width: 6px;
        }

        .coligo-assistance-widget-loading i:nth-child(2) {
          animation-delay: 0.16s;
        }

        .coligo-assistance-widget-loading i:nth-child(3) {
          animation-delay: 0.32s;
        }

        @keyframes coligoWidgetPulse {
          0%,
          80%,
          100% {
            opacity: 0.35;
            transform: translateY(0);
          }

          40% {
            opacity: 1;
            transform: translateY(-3px);
          }
        }

        .coligo-assistance-ticket-card {
          align-items: center;
          background: linear-gradient(135deg, #eef6ff 0%, #ecfeff 100%);
          border: 1px solid rgba(8, 126, 232, 0.14);
          border-radius: 18px;
          display: flex;
          flex: 0 0 auto;
          gap: 12px;
          justify-content: space-between;
          padding: 12px;
        }

        .coligo-assistance-ticket-card div {
          display: grid;
          gap: 3px;
          min-width: 0;
        }

        .coligo-assistance-ticket-card span {
          color: #075db5;
          font-size: 0.66rem;
          font-weight: 950;
          letter-spacing: 0.04em;
          text-transform: uppercase;
        }

        .coligo-assistance-ticket-card strong {
          color: #0f172a;
          font-size: 0.84rem;
          font-weight: 950;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .coligo-assistance-ticket-card p {
          color: #64748b;
          font-size: 0.74rem;
          font-weight: 800;
          margin: 0;
        }

        .coligo-assistance-ticket-card button {
          background: linear-gradient(135deg, #0f6fd6, #11b5d8);
          border: none;
          border-radius: 999px;
          color: #ffffff;
          cursor: pointer;
          flex: 0 0 auto;
          font: inherit;
          font-size: 0.75rem;
          font-weight: 950;
          min-height: 38px;
          padding: 0 13px;
        }

        .coligo-assistance-widget-form {
          display: grid;
          flex: 0 0 auto;
          gap: 8px;
          grid-template-columns: minmax(0, 1fr) 82px;
          margin-top: auto;
        }

        .coligo-assistance-widget-form textarea {
          background: #ffffff;
          border: 1px solid rgba(8, 126, 232, 0.16);
          border-radius: 17px;
          color: #0f172a;
          font: inherit;
          font-size: 0.88rem;
          font-weight: 750;
          min-height: 54px;
          outline: none;
          padding: 12px;
          resize: none;
        }

        .coligo-assistance-widget-form textarea:focus {
          border-color: rgba(5, 184, 202, 0.7);
          box-shadow: 0 0 0 4px rgba(5, 184, 202, 0.14);
        }

        .coligo-assistance-widget-form button {
          background: linear-gradient(135deg, #0f6fd6, #11b5d8);
          border: none;
          border-radius: 17px;
          color: #ffffff;
          cursor: pointer;
          font: inherit;
          font-size: 0.82rem;
          font-weight: 950;
          min-height: 54px;
          padding: 0 10px;
        }

        .coligo-assistance-widget-form button:disabled {
          cursor: not-allowed;
          opacity: 0.58;
        }

        @media (max-width: 720px) {
          .coligo-assistance-floating-button {
            bottom: 84px;
            height: 58px;
            min-width: 58px;
            padding: 0 15px;
            right: 18px;
          }

          .coligo-assistance-floating-text {
            display: none;
          }

          .coligo-assistance-floating-icon {
            height: 38px;
            min-width: 38px;
          }

          .coligo-assistance-widget {
            bottom: 152px;
            height: min(520px, calc(100vh - 190px));
            right: 14px;
            width: calc(100vw - 28px);
          }

          .coligo-assistance-ticket-card {
            align-items: stretch;
            flex-direction: column;
          }

          .coligo-assistance-ticket-card button {
            width: 100%;
          }

          .coligo-assistance-widget-form {
            grid-template-columns: 1fr;
          }

          .coligo-assistance-widget-form button {
            min-height: 46px;
          }
        }
      `}</style>
    </>
  );
}
