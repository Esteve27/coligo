'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  apiJson,
  getActionBlockedFromError,
  getActionBlockedFromUser,
  getFriendlyApiErrorMessage,
  getUserProfile,
  getUserToken,
  type ActionBlockedInfo,
  type AuthUser,
} from '../../lib/api';
import { useLanguage } from '../../lib/useLanguage';
import ActionBlockedCard from '../components/ActionBlockedCard';
import ActionFeedback from '../components/ActionFeedback';
import AppNavbar from '../components/AppNavbar';
import ReportMessageModal from '../components/ReportMessageModal';

type Person = {
  id?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
};

type ParcelItem = {
  id?: string;
  title?: string;
  category?: string;
  departureCountry?: string;
  departureCity?: string;
  arrivalCountry?: string;
  arrivalCity?: string;
};

type TripItem = {
  id?: string;
  departureCountry?: string;
  departureCity?: string;
  arrivalCountry?: string;
  arrivalCity?: string;
  departureDate?: string;
  arrivalDate?: string;
};

type BookingItem = {
  id: string;
  status?: string;
  paymentStatus?: string;
  senderId?: string;
  travelerId?: string;
  createdAt?: string;
  updatedAt?: string;
  parcel?: ParcelItem;
  trip?: TripItem;
  sender?: Person;
  traveler?: Person;
};

type MessageItem = {
  id: string;
  bookingId?: string;
  senderId?: string;
  recipientId?: string;
  content?: string;
  status?: string;
  moderationStatus?: string;
  isRead?: boolean;
  isReported?: boolean;
  reportReason?: string;
  reportMessage?: string;
  reportedAt?: string;
  readAt?: string;
  createdAt?: string;
  updatedAt?: string;
  sender?: Person;
  recipient?: Person;
};

type ConversationItem = {
  bookingId: string;
  booking?: BookingItem;
  lastMessage?: MessageItem | null;
  unreadCount?: number;
  otherUser?: Person;
  updatedAt?: string;
};

type ConversationResponse = {
  booking?: BookingItem;
  otherUser?: Person;
  messages?: MessageItem[];
};

function normalizeList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];

  if (
    typeof data === 'object' &&
    data !== null &&
    'items' in data &&
    Array.isArray((data as { items: unknown }).items)
  ) {
    return (data as { items: T[] }).items;
  }

  if (
    typeof data === 'object' &&
    data !== null &&
    'data' in data &&
    Array.isArray((data as { data: unknown }).data)
  ) {
    return (data as { data: T[] }).data;
  }

  return [];
}

const msgText = {
  fr: {
    heroTitle: 'Messagerie sécurisée.',
    heroDesc:
      "Discutez uniquement avec l'expéditeur ou le voyageur lié à une réservation. Chaque conversation reste attachée à son dossier.",
    heroUnread: 'Messages non lus',
    profileCard: 'Vos conversations liées aux réservations.',
    profileCardNamed: (firstName: string) =>
      `${firstName}, vos conversations liées aux réservations.`,
    sidebarTitle: 'Conversations',
    sidebarSubtitle: 'Réservations avec messagerie active.',
    sidebarLink: 'Réservations',
    loadingConversations: 'Chargement...',
    noConversation: 'Aucune conversation.',
    noConversationDesc:
      "Les conversations apparaîtront ici lorsqu'une réservation vous concerne.",
    selectConversation: 'Sélectionnez une conversation.',
    selectConversationDesc:
      'Choisissez une réservation à gauche pour afficher les messages.',
    conversationLabel: 'Conversation liée à une réservation',
    bookingLabel: 'Réservation',
    loadingMessages: 'Chargement des messages...',
    noMessage: 'Aucun message.',
    noMessageDesc: 'Envoyez le premier message lié à cette réservation.',
    previewEmpty: 'Aucun message pour le moment.',
    you: 'Vous',
    reporting: 'Signalement...',
    report: 'Signaler',
    reported: 'Signalé',
    hiddenMessage: 'Message masqué',
    composerPlaceholder: 'Écrivez votre message...',
    composerInfo:
      'Les messages sont limités aux utilisateurs liés à cette réservation.',
    safetyNotice:
      'Pour votre sécurité, ne partagez pas vos coordonnées ni de moyen de paiement hors ColiTrip.',
    sendLoading: 'Envoi...',
    send: 'Envoyer',
    viewBooking: 'Voir réservation',
    errorLoadConversations: 'Impossible de charger les conversations.',
    errorLoadMessages: 'Impossible de charger cette conversation.',
    errorSendMessage: "Impossible d'envoyer ce message.",
    errorReportMessage: 'Impossible de signaler ce message.',
    errorNoConversation: 'Sélectionnez une conversation.',
    errorEmptyMessage: 'Le message ne peut pas être vide.',
    successSent: 'Message envoyé.',
    successReported: "Message signalé à l'équipe ColiTrip.",
    unknownUser: 'Utilisateur',
    departure: 'Départ',
    arrival: 'Arrivée',
    defaultReportReason: 'Contenu suspect',
  },
  en: {
    heroTitle: 'Secure messaging.',
    heroDesc:
      'Chat only with the sender or traveler linked to a booking. Each conversation stays attached to its file.',
    heroUnread: 'Unread messages',
    profileCard: 'Your booking conversations.',
    profileCardNamed: (firstName: string) =>
      `${firstName}, your booking conversations.`,
    sidebarTitle: 'Conversations',
    sidebarSubtitle: 'Bookings with active messaging.',
    sidebarLink: 'Bookings',
    loadingConversations: 'Loading...',
    noConversation: 'No conversation.',
    noConversationDesc:
      'Conversations will appear here when a booking involves you.',
    selectConversation: 'Select a conversation.',
    selectConversationDesc:
      'Choose a booking on the left to view messages.',
    conversationLabel: 'Conversation linked to a booking',
    bookingLabel: 'Booking',
    loadingMessages: 'Loading messages...',
    noMessage: 'No message.',
    noMessageDesc: 'Send the first message linked to this booking.',
    previewEmpty: 'No messages yet.',
    you: 'You',
    reporting: 'Reporting...',
    report: 'Report',
    reported: 'Reported',
    hiddenMessage: 'Hidden message',
    composerPlaceholder: 'Write your message...',
    composerInfo: 'Messages are limited to users linked to this booking.',
    safetyNotice:
      'For your safety, do not share contact details or payment methods outside ColiTrip.',
    sendLoading: 'Sending...',
    send: 'Send',
    viewBooking: 'View booking',
    errorLoadConversations: 'Unable to load conversations.',
    errorLoadMessages: 'Unable to load this conversation.',
    errorSendMessage: 'Unable to send this message.',
    errorReportMessage: 'Unable to report this message.',
    errorNoConversation: 'Select a conversation.',
    errorEmptyMessage: 'Message cannot be empty.',
    successSent: 'Message sent.',
    successReported: 'Message reported to the ColiTrip team.',
    unknownUser: 'User',
    departure: 'Departure',
    arrival: 'Arrival',
    defaultReportReason: 'Suspicious content',
  },
};

function getPersonName(person?: Person, language = 'fr') {
  const fullName = `${person?.firstName ?? ''} ${person?.lastName ?? ''}`.trim();

  return fullName || person?.email || (language === 'en' ? 'User' : 'Utilisateur');
}

function formatDateTime(value?: string, language = 'fr') {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString(language === 'en' ? 'en-CA' : 'fr-CA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getRoute(booking?: BookingItem, language = 'fr') {
  const departure =
    booking?.trip?.departureCity ??
    booking?.parcel?.departureCity ??
    booking?.trip?.departureCountry ??
    booking?.parcel?.departureCountry ??
    (language === 'en' ? 'Departure' : 'Départ');

  const arrival =
    booking?.trip?.arrivalCity ??
    booking?.parcel?.arrivalCity ??
    booking?.trip?.arrivalCountry ??
    booking?.parcel?.arrivalCountry ??
    (language === 'en' ? 'Arrival' : 'Arrivée');

  return `${departure} → ${arrival}`;
}

function getConversationTitle(conversation: ConversationItem, language = 'fr') {
  return (
    conversation.booking?.parcel?.title ??
    `${language === 'en' ? 'Booking' : 'Réservation'} ${conversation.bookingId.slice(0, 8)}`
  );
}

function getCounterpartRole(
  booking?: BookingItem | null,
  userId?: string,
  language = 'fr',
) {
  if (!booking || !userId) return '';

  if (booking.senderId === userId) {
    return language === 'en' ? 'Traveler' : 'Voyageur';
  }

  if (booking.travelerId === userId) {
    return language === 'en' ? 'Sender' : 'Expéditeur';
  }

  return '';
}

function getMessagePreview(message?: MessageItem | null, language = 'fr') {
  if (!message?.content)
    return language === 'en' ? 'No messages yet.' : 'Aucun message pour le moment.';

  if (message.content.length <= 90) return message.content;

  return `${message.content.slice(0, 90)}...`;
}

function getBookingStatusLabel(status?: string, language = 'fr') {
  if (language === 'en') {
    const en: Record<string, string> = {
      pending: 'Pending',
      accepted: 'Accepted',
      picked_up: 'Parcel picked up',
      in_transit: 'In transit',
      delivered: 'Delivered',
      cancelled: 'Cancelled',
      disputed: 'Disputed',
    };

    return en[status ?? ''] ?? status ?? '—';
  }

  const fr: Record<string, string> = {
    pending: 'En attente',
    accepted: 'Acceptée',
    picked_up: 'Colis récupéré',
    in_transit: 'En transit',
    delivered: 'Livrée',
    cancelled: 'Annulée',
    disputed: 'En litige',
  };

  return fr[status ?? ''] ?? status ?? '—';
}

function canReportMessage(message: MessageItem, user: AuthUser | null) {
  if (!user?.id) return false;

  if (message.senderId === user.id) return false;

  if (message.isReported) return false;

  if (message.status === 'archived') return false;

  return true;
}

function getReportLabel(message: MessageItem, language = 'fr') {
  if (message.moderationStatus === 'hidden') {
    return language === 'en' ? 'Hidden message' : 'Message masqué';
  }

  if (message.isReported || message.moderationStatus === 'reported') {
    return language === 'en' ? 'Reported' : 'Signalé';
  }

  return language === 'en' ? 'Report' : 'Signaler';
}

function MessagesPageContent() {
  const searchParams = useSearchParams();
  const bookingIdFromUrl = searchParams.get('bookingId') ?? '';
  const { language } = useLanguage();
  const t = msgText[language];

  const [user, setUser] = useState<AuthUser | null>(null);
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [selectedBookingId, setSelectedBookingId] = useState(bookingIdFromUrl);
  const [activeBooking, setActiveBooking] = useState<BookingItem | null>(null);
  const [activeOtherUser, setActiveOtherUser] = useState<Person | undefined>();
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [messageText, setMessageText] = useState('');
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [reportingMessageId, setReportingMessageId] = useState('');
  const [reportTarget, setReportTarget] = useState<MessageItem | null>(null);
  const [reportReason, setReportReason] = useState(t.defaultReportReason);
  const [reportDetails, setReportDetails] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [blocked, setBlocked] = useState<ActionBlockedInfo | null>(null);
  const threadRef = useRef<HTMLDivElement | null>(null);

  const totalUnread = useMemo(() => {
    return conversations.reduce(
      (total, conversation) => total + Number(conversation.unreadCount ?? 0),
      0,
    );
  }, [conversations]);

  useEffect(() => {
    if (loadingMessages) return;

    const node = threadRef.current;

    if (node) {
      node.scrollTop = node.scrollHeight;
    }
  }, [messages, loadingMessages, selectedBookingId]);

  async function loadConversations(token: string, preferredBookingId?: string) {
    setLoadingConversations(true);
    setError('');

    try {
      const data = await apiJson<unknown>('/messaging/conversations', {
        method: 'GET',
        token,
      });

      const loadedConversations = normalizeList<ConversationItem>(data);

      setConversations(loadedConversations);

      const nextBookingId =
        preferredBookingId ||
        selectedBookingId ||
        loadedConversations[0]?.bookingId ||
        '';

      if (nextBookingId) {
        setSelectedBookingId(nextBookingId);
      }
    } catch (err) {
      const blockedInfo = getActionBlockedFromError(err);

      if (blockedInfo) {
        setBlocked(blockedInfo);
        setError('');
      } else {
        setError(
          getFriendlyApiErrorMessage(err, t.errorLoadConversations),
        );
      }
    } finally {
      setLoadingConversations(false);
    }
  }

  async function loadMessages(bookingId: string, token?: string) {
    const currentToken = token ?? getUserToken();

    if (!currentToken || !bookingId) return;

    setLoadingMessages(true);
    setError('');

    try {
      const data = await apiJson<ConversationResponse>(
        `/messaging/bookings/${bookingId}/messages`,
        {
          method: 'GET',
          token: currentToken,
        },
      );

      setActiveBooking(data.booking ?? null);
      setActiveOtherUser(data.otherUser);
      setMessages(Array.isArray(data.messages) ? data.messages : []);

      window.history.replaceState(null, '', `/messages?bookingId=${bookingId}`);

      await loadConversations(currentToken, bookingId);

      window.dispatchEvent(new Event('coligo-notifications-updated'));
    } catch (err) {
      const blockedInfo = getActionBlockedFromError(err);

      if (blockedInfo) {
        setBlocked(blockedInfo);
        setError('');
      } else {
        setError(
          getFriendlyApiErrorMessage(err, t.errorLoadMessages),
        );
      }
    } finally {
      setLoadingMessages(false);
    }
  }

  useEffect(() => {
    async function initializeMessages() {
      const token = getUserToken();
      const profile = getUserProfile();

      if (!token) {
        window.location.href = '/login';
        return;
      }

      setUser(profile);
      setBlocked(getActionBlockedFromUser(profile));

      await loadConversations(token, bookingIdFromUrl);
    }

    initializeMessages();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingIdFromUrl]);

  useEffect(() => {
    const token = getUserToken();

    if (!token || !selectedBookingId) return;

    loadMessages(selectedBookingId, token);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBookingId]);

  async function selectConversation(bookingId: string) {
    setSelectedBookingId(bookingId);
    setSuccess('');
    setError('');
  }

  async function sendMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const token = getUserToken();

    if (!token) {
      window.location.href = '/login';
      return;
    }

    const accountBlocked = getActionBlockedFromUser(user);

    if (accountBlocked) {
      setBlocked(accountBlocked);
      setError('');
      return;
    }

    if (!selectedBookingId) {
      setError(t.errorNoConversation);
      return;
    }

    const content = messageText.trim();

    if (!content) {
      setError(t.errorEmptyMessage);
      return;
    }

    setSending(true);
    setError('');
    setSuccess('');

    try {
      await apiJson<MessageItem>(
        `/messaging/bookings/${selectedBookingId}/messages`,
        {
          method: 'POST',
          token,
          body: {
            content,
            clientReference: `web-${Date.now()}`,
          },
        },
      );

      setMessageText('');
      setSuccess(t.successSent);

      await loadMessages(selectedBookingId, token);

      window.dispatchEvent(new Event('coligo-notifications-updated'));
    } catch (err) {
      const blockedInfo = getActionBlockedFromError(err);

      if (blockedInfo) {
        setBlocked(blockedInfo);
        setError('');
      } else {
        setError(
          getFriendlyApiErrorMessage(err, t.errorSendMessage),
        );
      }
    } finally {
      setSending(false);
    }
  }

  function reportMessage(message: MessageItem) {
    setReportTarget(message);
    setReportReason(t.defaultReportReason);
    setReportDetails('');
    setError('');
    setSuccess('');
  }

  async function submitMessageReport() {
    const token = getUserToken();

    if (!token) {
      window.location.href = '/login';
      return;
    }

    if (!reportTarget) {
      return;
    }

    setReportingMessageId(reportTarget.id);
    setError('');
    setSuccess('');

    try {
      await apiJson(`/messaging/messages/${reportTarget.id}/report`, {
        method: 'PATCH',
        token,
        body: {
          reason: reportReason.trim() || t.defaultReportReason,
          message: reportDetails.trim() || undefined,
        },
      });

      setSuccess(t.successReported);
      setReportTarget(null);
      setReportReason(t.defaultReportReason);
      setReportDetails('');

      if (selectedBookingId) {
        await loadMessages(selectedBookingId, token);
      }

      window.dispatchEvent(new Event('coligo-notifications-updated'));
    } catch (err) {
      setError(
        getFriendlyApiErrorMessage(err, t.errorReportMessage),
      );
    } finally {
      setReportingMessageId('');
    }
  }

  return (
    <main className="account-page messages-page">
      <AppNavbar subtitle="Messages" />

      <ReportMessageModal
        open={Boolean(reportTarget)}
        reason={reportReason}
        details={reportDetails}
        loading={Boolean(reportingMessageId)}
        onReasonChange={setReportReason}
        onDetailsChange={setReportDetails}
        onCancel={() => setReportTarget(null)}
        onSubmit={submitMessageReport}
      />

      <section className="account-hero messages-hero">
        <div>
          <span className="eyebrow">MESSAGES</span>

          <h1>{t.heroTitle}</h1>

          <p>{t.heroDesc}</p>
        </div>

        <div className="account-profile-card">
          <span>{t.heroUnread}</span>
          <strong>{totalUnread}</strong>
          <p>
            {user?.firstName
              ? t.profileCardNamed(user.firstName)
              : t.profileCard}
          </p>
        </div>
      </section>

      <section className="messages-layout">
        <aside className="messages-sidebar">
          <div className="messages-sidebar-header">
            <div>
              <h2>{t.sidebarTitle}</h2>
              <p>{t.sidebarSubtitle}</p>
            </div>

            <Link href="/bookings" className="btn secondary">
              {t.sidebarLink}
            </Link>
          </div>

          {loadingConversations ? (
            <div className="messages-skeleton-list" aria-hidden="true">
              <div className="messages-skeleton-card" />
              <div className="messages-skeleton-card" />
              <div className="messages-skeleton-card" />
            </div>
          ) : null}

          {!loadingConversations && conversations.length === 0 ? (
            <div className="messages-empty">
              <h3>{t.noConversation}</h3>
              <p>{t.noConversationDesc}</p>
            </div>
          ) : null}

          {!loadingConversations && conversations.length > 0 ? (
            <div className="messages-conversation-list">
              {conversations.map((conversation) => {
                const isActive = conversation.bookingId === selectedBookingId;

                return (
                  <button
                    type="button"
                    className={
                      isActive
                        ? 'messages-conversation-card active'
                        : 'messages-conversation-card'
                    }
                    key={conversation.bookingId}
                    onClick={() => selectConversation(conversation.bookingId)}
                  >
                    <div>
                      <strong>{getConversationTitle(conversation, language)}</strong>

                      <span>{getRoute(conversation.booking, language)}</span>
                    </div>

                    <p>{getMessagePreview(conversation.lastMessage, language)}</p>

                    <footer>
                      <span>
                        {conversation.lastMessage?.createdAt
                          ? formatDateTime(conversation.lastMessage.createdAt, language)
                          : getBookingStatusLabel(conversation.booking?.status, language)}
                      </span>

                      {Number(conversation.unreadCount ?? 0) > 0 ? (
                        <em>{conversation.unreadCount}</em>
                      ) : null}
                    </footer>
                  </button>
                );
              })}
            </div>
          ) : null}
        </aside>

        <section
          className={
            selectedBookingId
              ? 'messages-thread-panel'
              : 'messages-thread-panel empty'
          }
        >
          {!selectedBookingId ? (
            <div className="messages-thread-empty">
              <h2>{t.selectConversation}</h2>
              <p>{t.selectConversationDesc}</p>
            </div>
          ) : null}

          {selectedBookingId ? (
            <>
              <div className="messages-thread-header">
                <div>
                  <span>{t.conversationLabel}</span>

                  <h2>
                    {activeOtherUser
                      ? getPersonName(activeOtherUser, language)
                      : t.bookingLabel}
                    {getCounterpartRole(activeBooking, user?.id, language) ? (
                      <em className="messages-role-chip">
                        {getCounterpartRole(activeBooking, user?.id, language)}
                      </em>
                    ) : null}
                  </h2>

                  <p>
                    {activeBooking
                      ? `${getRoute(activeBooking, language)} · ${getBookingStatusLabel(
                          activeBooking.status,
                          language,
                        )}`
                      : `${t.bookingLabel} ${selectedBookingId}`}
                  </p>
                </div>

                <Link href="/bookings" className="btn secondary">
                  {t.viewBooking}
                </Link>
              </div>

              <ActionBlockedCard blocked={blocked} compact />

              <ActionFeedback type="error" message={error} onDismiss={() => setError('')} />
              <ActionFeedback type="success" message={success} onDismiss={() => setSuccess('')} />

              <div className="messages-thread" ref={threadRef}>
                {loadingMessages ? (
                  <div className="messages-skeleton-thread" aria-hidden="true">
                    <div className="messages-skeleton-bubble received" />
                    <div className="messages-skeleton-bubble mine" />
                    <div className="messages-skeleton-bubble received" />
                  </div>
                ) : null}

                {!loadingMessages && messages.length === 0 ? (
                  <div className="messages-thread-empty compact">
                    <h3>{t.noMessage}</h3>
                    <p>{t.noMessageDesc}</p>
                  </div>
                ) : null}

                {!loadingMessages && messages.length > 0
                  ? messages.map((message) => {
                      const isMine = message.senderId === user?.id;
                      const reportable = canReportMessage(message, user);
                      const isReporting = reportingMessageId === message.id;

                      return (
                        <article
                          className={
                            isMine
                              ? 'message-bubble mine'
                              : 'message-bubble received'
                          }
                          key={message.id}
                        >
                          <div>
                            <strong>
                              {isMine ? t.you : getPersonName(message.sender, language)}
                            </strong>

                            <span>{formatDateTime(message.createdAt, language)}</span>
                          </div>

                          <p>{message.content}</p>

                          <footer className="message-bubble-footer">
                            {message.isReported ? (
                              <span className="message-report-status">
                                {getReportLabel(message, language)}
                              </span>
                            ) : null}

                            {reportable ? (
                              <button
                                type="button"
                                className="message-report-button"
                                disabled={isReporting}
                                onClick={() => reportMessage(message)}
                              >
                                {isReporting ? t.reporting : t.report}
                              </button>
                            ) : null}
                          </footer>
                        </article>
                      );
                    })
                  : null}
              </div>

              <p className="messages-safety-notice">{t.safetyNotice}</p>

              <form className="messages-composer" onSubmit={sendMessage}>
                <textarea
                  value={messageText}
                  onChange={(event) => setMessageText(event.target.value)}
                  placeholder={t.composerPlaceholder}
                  rows={4}
                  disabled={sending || Boolean(blocked)}
                />

                <div>
                  <span>{t.composerInfo}</span>

                  <button
                    type="submit"
                    className="btn primary"
                    disabled={sending || Boolean(blocked)}
                  >
                    {sending ? t.sendLoading : t.send}
                  </button>
                </div>
              </form>
            </>
          ) : null}
        </section>
      </section>
    </main>
  );
}

function MessagesLoadingFallback() {
  const { language } = useLanguage();

  return (
    <main className="account-page messages-page">
      <div className="account-loading">
        {language === 'en' ? 'Loading...' : 'Chargement...'}
      </div>
    </main>
  );
}

export default function MessagesPage() {
  return (
    <Suspense fallback={<MessagesLoadingFallback />}>
      <MessagesPageContent />
    </Suspense>
  );
}
