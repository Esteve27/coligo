'use client';

import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useLanguage } from '../../lib/useLanguage';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

const INITIAL_GREETING_KEY = '__initial_greeting__';

type ChatMessage = {
  role: 'user' | 'assistant';
  content: string;
};

type SupportResponse = {
  provider: 'openai';
  model: string;
  reply: string;
  createdAt: string;
};

const aiSupportText = {
  fr: {
    heroEyebrow: 'ColiTrip Assistance',
    heroTitle: 'Assistant support ColiTrip',
    heroDesc:
      'Aide intelligente pour comprendre vos colis, trajets, réservations, paiements, litiges et règles de sécurité.',
    backBtn: 'Retour',
    alertMustLogin: 'Vous devez être connecté pour utiliser ColiTrip Assistance.',
    userLabel: 'Vous',
    assistantLabel: 'ColiTrip Assistance',
    loadingText: 'En train de répondre...',
    placeholder: 'Écrivez votre question ici...',
    sendingBtn: 'Envoi...',
    sendBtn: 'Envoyer',
    initialGreeting:
      'Bonjour, je suis le support ColiTrip. Je peux vous aider avec les colis, trajets, réservations, paiements, litiges et règles de sécurité.',
    errorFallback: 'Impossible de contacter ColiTrip Assistance.',
    errorChatReply:
      'Je ne peux pas répondre pour le moment. Assurez-vous d\'être connecté et que le service ColiTrip est disponible.',
  },
  en: {
    heroEyebrow: 'ColiTrip Assistance',
    heroTitle: 'ColiTrip Support Assistant',
    heroDesc:
      'Intelligent help to understand your parcels, trips, bookings, payments, disputes and safety rules.',
    backBtn: 'Back',
    alertMustLogin: 'You must be logged in to use ColiTrip Assistance.',
    userLabel: 'You',
    assistantLabel: 'ColiTrip Assistance',
    loadingText: 'Answering...',
    placeholder: 'Write your question here...',
    sendingBtn: 'Sending...',
    sendBtn: 'Send',
    initialGreeting:
      'Hello, I am ColiTrip Support. I can help with parcels, trips, bookings, payments, disputes and safety rules.',
    errorFallback: 'Unable to contact ColiTrip Assistance.',
    errorChatReply:
      'I cannot answer right now. Make sure you are logged in and that the ColiTrip service is available.',
  },
};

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

export default function AiSupportPage() {
  const { language } = useLanguage();
  const t = aiSupportText[language];

  const [token, setToken] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content: INITIAL_GREETING_KEY,
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const bottomRef = useRef<HTMLDivElement | null>(null);

  const canSend = useMemo(() => {
    return Boolean(input.trim()) && Boolean(token.trim()) && !loading;
  }, [input, token, loading]);

  useEffect(() => {
    setToken(findTokenInStorage());
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'end',
    });
  }, [messages, loading]);

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const message = input.trim();

    if (!message || !token.trim()) return;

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
          context: {
            page: 'ai-support',
          },
        }),
      });

      const raw = await response.text();
      const data = raw ? JSON.parse(raw) : null;

      if (!response.ok) {
        const apiMessage =
          data && typeof data === 'object' && 'message' in data
            ? String(data.message)
            : `Error API ${response.status}`;

        throw new Error(apiMessage);
      }

      const supportResponse = data as SupportResponse;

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
          : t.errorFallback,
      );

      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          content: t.errorChatReply,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="coligo-assistance-page">
      <section className="coligo-assistance-shell">
        <header className="coligo-assistance-hero">
          <div className="coligo-assistance-hero-content">
            <span className="coligo-assistance-pill">{t.heroEyebrow}</span>

            <h1>{t.heroTitle}</h1>

            <p>{t.heroDesc}</p>
          </div>

          <a href="/" className="coligo-assistance-back">
            {t.backBtn}
          </a>
        </header>

        {!token ? (
          <div className="coligo-assistance-warning">
            {t.alertMustLogin}
          </div>
        ) : null}

        {error ? (
          <div className="coligo-assistance-error">
            {error}
          </div>
        ) : null}

        <section className="coligo-assistance-chat">
          {messages.map((message, index) => (
            <article
              className={
                message.role === 'user'
                  ? 'coligo-assistance-message user'
                  : 'coligo-assistance-message assistant'
              }
              key={`${message.role}-${index}`}
            >
              <strong>
                {message.role === 'user' ? t.userLabel : t.assistantLabel}
              </strong>

              <p>
                {message.content === INITIAL_GREETING_KEY
                  ? t.initialGreeting
                  : message.content}
              </p>
            </article>
          ))}

          {loading ? (
            <article className="coligo-assistance-message assistant loading">
              <strong>{t.assistantLabel}</strong>

              <p>
                <span className="coligo-assistance-dots">
                  <span />
                  <span />
                  <span />
                </span>
                {t.loadingText}
              </p>
            </article>
          ) : null}

          <div ref={bottomRef} />
        </section>

        <form className="coligo-assistance-form" onSubmit={sendMessage}>
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={t.placeholder}
            rows={3}
          />

          <button type="submit" disabled={!canSend}>
            {loading ? t.sendingBtn : t.sendBtn}
          </button>
        </form>
      </section>

      <style jsx>{`
        .coligo-assistance-page {
          background:
            radial-gradient(circle at top left, rgba(17, 181, 216, 0.22), transparent 38%),
            linear-gradient(135deg, #f4f9ff 0%, #eaf8fb 100%);
          color: #0f172a;
          min-height: 100vh;
          padding: 28px;
        }

        .coligo-assistance-shell {
          background: rgba(255, 255, 255, 0.9);
          border: 1px solid rgba(8, 126, 232, 0.12);
          border-radius: 32px;
          box-shadow: 0 30px 90px rgba(15, 23, 42, 0.13);
          display: grid;
          gap: 16px;
          margin: 0 auto;
          max-width: 1060px;
          min-height: calc(100vh - 56px);
          padding: 18px;
        }

        .coligo-assistance-hero {
          align-items: center;
          background:
            radial-gradient(circle at top right, rgba(255, 255, 255, 0.22), transparent 30%),
            linear-gradient(135deg, #0f6fd6 0%, #12b5d8 100%);
          border-radius: 26px;
          color: #ffffff;
          display: flex;
          gap: 18px;
          justify-content: space-between;
          min-height: 150px;
          padding: 26px;
        }

        .coligo-assistance-pill {
          background: rgba(255, 255, 255, 0.16);
          border: 1px solid rgba(255, 255, 255, 0.16);
          border-radius: 999px;
          display: inline-flex;
          font-size: 0.75rem;
          font-weight: 950;
          letter-spacing: 0.05em;
          margin-bottom: 14px;
          padding: 8px 13px;
          text-transform: uppercase;
        }

        .coligo-assistance-hero h1 {
          font-size: clamp(2rem, 4vw, 3.2rem);
          font-weight: 1000;
          letter-spacing: -0.055em;
          line-height: 0.98;
          margin: 0 0 12px;
        }

        .coligo-assistance-hero p {
          font-size: 0.98rem;
          line-height: 1.5;
          margin: 0;
          max-width: 720px;
          opacity: 0.94;
        }

        .coligo-assistance-back {
          align-items: center;
          background: rgba(255, 255, 255, 0.14);
          border: 1px solid rgba(255, 255, 255, 0.28);
          border-radius: 999px;
          color: #ffffff;
          display: inline-flex;
          font-weight: 950;
          justify-content: center;
          min-height: 46px;
          padding: 0 18px;
          text-decoration: none;
          white-space: nowrap;
        }

        .coligo-assistance-warning,
        .coligo-assistance-error {
          border-radius: 18px;
          font-weight: 850;
          padding: 14px 16px;
        }

        .coligo-assistance-warning {
          background: #fef3c7;
          color: #92400e;
        }

        .coligo-assistance-error {
          background: #fee2e2;
          color: #991b1b;
        }

        .coligo-assistance-chat {
          align-content: flex-start;
          background: #f8fbff;
          border: 1px solid rgba(8, 126, 232, 0.1);
          border-radius: 26px;
          display: grid;
          gap: 14px;
          max-height: calc(100vh - 330px);
          min-height: 380px;
          overflow: auto;
          padding: 16px;
          scroll-behavior: smooth;
        }

        .coligo-assistance-message {
          border-radius: 22px;
          display: grid;
          gap: 8px;
          max-width: 78%;
          padding: 15px 17px;
        }

        .coligo-assistance-message strong {
          font-size: 0.75rem;
          font-weight: 950;
          letter-spacing: 0.04em;
          text-transform: uppercase;
        }

        .coligo-assistance-message p {
          font-size: 0.94rem;
          font-weight: 750;
          line-height: 1.6;
          margin: 0;
          white-space: pre-wrap;
        }

        .coligo-assistance-message.assistant {
          background: #ffffff;
          border: 1px solid rgba(8, 126, 232, 0.12);
          box-shadow: 0 12px 28px rgba(15, 23, 42, 0.04);
          color: #0f172a;
          justify-self: start;
        }

        .coligo-assistance-message.assistant strong {
          color: #075db5;
        }

        .coligo-assistance-message.user {
          background: linear-gradient(135deg, #0f6fd6, #11b5d8);
          box-shadow: 0 14px 30px rgba(8, 126, 232, 0.16);
          color: #ffffff;
          justify-self: end;
        }

        .coligo-assistance-message.loading p {
          align-items: center;
          display: inline-flex;
          gap: 10px;
        }

        .coligo-assistance-dots {
          align-items: center;
          display: inline-flex;
          gap: 4px;
        }

        .coligo-assistance-dots span {
          animation: coligoAssistancePulse 1s infinite ease-in-out;
          background: #0f6fd6;
          border-radius: 50%;
          display: block;
          height: 7px;
          width: 7px;
        }

        .coligo-assistance-dots span:nth-child(2) {
          animation-delay: 0.16s;
        }

        .coligo-assistance-dots span:nth-child(3) {
          animation-delay: 0.32s;
        }

        @keyframes coligoAssistancePulse {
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

        .coligo-assistance-form {
          display: grid;
          gap: 12px;
          grid-template-columns: minmax(0, 1fr) 150px;
        }

        .coligo-assistance-form textarea {
          background: #ffffff;
          border: 1px solid rgba(8, 126, 232, 0.16);
          border-radius: 22px;
          color: #0f172a;
          font: inherit;
          font-weight: 750;
          min-height: 78px;
          outline: none;
          padding: 16px;
          resize: vertical;
        }

        .coligo-assistance-form textarea:focus {
          border-color: rgba(5, 184, 202, 0.7);
          box-shadow: 0 0 0 4px rgba(5, 184, 202, 0.14);
        }

        .coligo-assistance-form button {
          background: linear-gradient(135deg, #0f6fd6, #11b5d8);
          border: none;
          border-radius: 22px;
          color: #ffffff;
          cursor: pointer;
          font: inherit;
          font-weight: 950;
          padding: 0 18px;
        }

        .coligo-assistance-form button:disabled {
          cursor: not-allowed;
          opacity: 0.6;
        }

        @media (max-width: 760px) {
          .coligo-assistance-page {
            padding: 12px;
          }

          .coligo-assistance-shell {
            border-radius: 24px;
            min-height: calc(100vh - 24px);
          }

          .coligo-assistance-hero {
            align-items: flex-start;
            flex-direction: column;
          }

          .coligo-assistance-message {
            max-width: 100%;
          }

          .coligo-assistance-form {
            grid-template-columns: 1fr;
          }

          .coligo-assistance-form button {
            min-height: 54px;
          }
        }
      `}</style>
    </main>
  );
}
