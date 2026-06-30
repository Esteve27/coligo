'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import {
  apiJson,
  isBlockedAccountStatus,
  resolveStoredFrontendRole,
  type AuthUser,
} from '../../lib/api';
import { useLanguage } from '../../lib/useLanguage';


const USER_TOKEN_KEY = 'coligo-user-token';
const USER_PROFILE_KEY = 'coligo-user-profile';

function readUserToken() {
  if (typeof window === 'undefined') return '';

  return window.localStorage.getItem(USER_TOKEN_KEY) ?? '';
}

function readUserProfile(): AuthUser | null {
  if (typeof window === 'undefined') return null;

  const raw = window.localStorage.getItem(USER_PROFILE_KEY);

  if (!raw) return null;

  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

function clearSession() {
  if (typeof window === 'undefined') return;

  window.localStorage.removeItem(USER_TOKEN_KEY);
  window.localStorage.removeItem(USER_PROFILE_KEY);
}

type AppNavbarProps = {
  subtitle?: string;
};

type IconName =
  | 'home'
  | 'user'
  | 'box'
  | 'route'
  | 'calendar'
  | 'wallet'
  | 'message'
  | 'bell'
  | 'logout';

type UnreadCountResponse = {
  unread?: number;
  count?: number;
};

type MessageUnreadCountResponse = {
  unread?: number;
  count?: number;
};

const labels = {
  fr: {
    home: 'Accueil',
    account: 'Mon espace',
    parcels: 'Mes colis',
    trips: 'Mes trajets',
    wallet: 'Portefeuille',
    messages: 'Messages',
    bookings: 'Mes réservations',
    notifications: 'Notifications',
    logout: 'Déconnexion',
    login: 'Connexion',
  },
  en: {
    home: 'Home',
    account: 'My account',
    parcels: 'My parcels',
    trips: 'My trips',
    wallet: 'Wallet',
    messages: 'Messages',
    bookings: 'My bookings',
    notifications: 'Notifications',
    logout: 'Logout',
    login: 'Login',
  },
};

const subtitleTranslations: Record<string, { fr: string; en: string }> = {
  'User area': { fr: 'Mon espace', en: 'User area' },
  'My parcels': { fr: 'Mes colis', en: 'My parcels' },
  'My trips': { fr: 'Mes trajets', en: 'My trips' },
  'My bookings': { fr: 'Mes réservations', en: 'My bookings' },
  'Matching trips': { fr: 'Trajets compatibles', en: 'Matching trips' },
  'Publish a parcel': { fr: 'Publier un colis', en: 'Publish a parcel' },
  'Publish a trip': { fr: 'Publier un trajet', en: 'Publish a trip' },
  'Identity verification': { fr: 'Vérification d’identité', en: 'Identity verification' },
  'Disputes': { fr: 'Litiges', en: 'Disputes' },
  'Open a dispute': { fr: 'Ouvrir un litige', en: 'Open a dispute' },
  'Open un dispute': { fr: 'Ouvrir un litige', en: 'Open a dispute' },
  'Messages': { fr: 'Messages', en: 'Messages' },
  'Notifications': { fr: 'Notifications', en: 'Notifications' },
  'Wallet': { fr: 'Portefeuille', en: 'Wallet' },
  'Trouver des expéditeurs': { fr: 'Trouver des expéditeurs', en: 'Find senders' },
  'Find senders': { fr: 'Trouver des expéditeurs', en: 'Find senders' },
  'View senders': { fr: 'Trouver des expéditeurs', en: 'Find senders' },
  'Trouver des voyageurs': { fr: 'Trouver des voyageurs', en: 'Find travelers' },
  'Find travelers': { fr: 'Trouver des voyageurs', en: 'Find travelers' },
  'View travelers': { fr: 'Trouver des voyageurs', en: 'Find travelers' },
};

function translateSubtitle(subtitle: string | undefined, language: 'fr' | 'en') {
  if (!subtitle) return undefined;

  return subtitleTranslations[subtitle]?.[language] ?? subtitle;
}

function NavbarIcon({ name }: { name: IconName }) {
  const commonProps = {
    width: 20,
    height: 20,
    viewBox: '0 0 24 24',
    fill: 'none',
    xmlns: 'http://www.w3.org/2000/svg',
    'aria-hidden': true,
  };

  if (name === 'home') {
    return (
      <svg {...commonProps}>
        <path
          d="M4 10.7 12 4l8 6.7V20a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1v-9.3Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (name === 'user') {
    return (
      <svg {...commonProps}>
        <path
          d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <path
          d="M4.8 20c.9-4 3.5-6 7.2-6s6.3 2 7.2 6"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (name === 'box') {
    return (
      <svg {...commonProps}>
        <path
          d="m12 3 8 4.4v9.2L12 21l-8-4.4V7.4L12 3Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M4.6 7.7 12 12l7.4-4.3M12 12v8.3"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (name === 'route') {
    return (
      <svg {...commonProps}>
        <path
          d="M6.5 7.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM17.5 21.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <path
          d="M9 5h3.5a3.5 3.5 0 0 1 0 7H11a3.5 3.5 0 0 0 0 7h4"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (name === 'calendar') {
    return (
      <svg {...commonProps}>
        <path
          d="M7 3v3M17 3v3M4 9h16M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (name === 'wallet') {
    return (
      <svg {...commonProps}>
        <path
          d="M4 7.5A2.5 2.5 0 0 1 6.5 5H19a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H6.5A2.5 2.5 0 0 1 4 17.5v-10Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M4 8h15M15.5 14.5H20v-4h-4.5a2 2 0 0 0 0 4Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M16.5 12.5h.01"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (name === 'message') {
    return (
      <svg {...commonProps}>
        <path
          d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M7.5 9.5h9M7.5 13h6"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (name === 'bell') {
    return (
      <svg {...commonProps}>
        <path
          d="M18 9.8c0-3.4-2.2-5.8-6-5.8S6 6.4 6 9.8c0 5.3-2 6.2-2 6.2h16s-2-.9-2-6.2Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M9.5 18.5a2.5 2.5 0 0 0 5 0"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg {...commonProps}>
      <path
        d="M10 5H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h4M15 8l4 4-4 4M9 12h10"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function isActivePath(pathname: string, href: string) {
  if (href === '/') return pathname === '/';

  if (href === '/parcels' && pathname.startsWith('/matching')) return true;
  if (href === '/account' && pathname.startsWith('/kyc')) return true;

  return pathname === href || pathname.startsWith(`${href}/`);
}

function isAccountPage(pathname: string) {
  return pathname === '/account' || pathname.startsWith('/account/');
}

function redirectBlockedAccountToAccount(pathname: string, user: AuthUser | null) {
  if (typeof window === 'undefined') return false;

  if (!isBlockedAccountStatus(user?.accountStatus)) {
    return false;
  }

  if (isAccountPage(pathname)) {
    return false;
  }

  window.location.replace('/account?blocked=1');

  return true;
}

function getFrontendRole(user: AuthUser | null, token?: string | null): 'sender' | 'traveler' | null {
  return resolveStoredFrontendRole(user, token ?? undefined);
}

function getNavItems(user: AuthUser | null, token?: string | null) {
  const role = getFrontendRole(user, token);

  const baseItems = [
    {
      key: 'home',
      href: '/',
      icon: 'home' as IconName,
    },
    {
      key: 'account',
      href: '/account',
      icon: 'user' as IconName,
    },
  ];

  const senderItems =
    role === 'sender'
      ? [
          {
            key: 'parcels',
            href: '/parcels',
            icon: 'box' as IconName,
          },
        ]
      : [];

  const travelerItems =
    role === 'traveler'
      ? [
          {
            key: 'trips',
            href: '/trips',
            icon: 'route' as IconName,
          },
          {
            key: 'wallet',
            href: '/wallet',
            icon: 'wallet' as IconName,
          },
        ]
      : [];

  return [
    ...baseItems,
    ...senderItems,
    ...travelerItems,
    {
      key: 'messages',
      href: '/messages',
      icon: 'message' as IconName,
    },
    {
      key: 'bookings',
      href: '/bookings',
      icon: 'calendar' as IconName,
    },
    {
      key: 'notifications',
      href: '/notifications',
      icon: 'bell' as IconName,
    },
  ];
}

export default function AppNavbar({ subtitle }: AppNavbarProps) {
  const pathname = usePathname();
  const { language } = useLanguage();
  const t = labels[language];
  const translatedSubtitle = translateSubtitle(subtitle, language);

  const [mounted, setMounted] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);

  const navItems = useMemo(() => getNavItems(user, token), [user, token]);


  async function refreshUnreadCount(currentToken?: string | null) {
    if (!currentToken) {
      setUnreadCount(0);
      return;
    }

    try {
      const data = await apiJson<UnreadCountResponse>(
        '/notifications/me/unread-count',
        {
          method: 'GET',
          token: currentToken,
        },
      );

      setUnreadCount(Number(data.unread ?? data.count ?? 0));
    } catch {
      setUnreadCount(0);
    }
  }

  async function refreshUnreadMessagesCount(currentToken?: string | null) {
    if (!currentToken) {
      setUnreadMessagesCount(0);
      return;
    }

    try {
      const data = await apiJson<MessageUnreadCountResponse>(
        '/messaging/unread-count',
        {
          method: 'GET',
          token: currentToken,
        },
      );

      setUnreadMessagesCount(Number(data.unread ?? data.count ?? 0));
    } catch {
      setUnreadMessagesCount(0);
    }
  }

  useEffect(() => {
    setMounted(true);

    const currentToken = readUserToken();
    const currentUser = readUserProfile();

    if (currentToken && currentUser && !getFrontendRole(currentUser, currentToken)) {
      clearSession();
      window.location.replace('/login?frontendOnly=1');
      return;
    }

    setToken(currentToken);
    setUser(currentUser);

    const wasRedirected = redirectBlockedAccountToAccount(pathname, currentUser);

    if (wasRedirected) {
      return;
    }

    if (isBlockedAccountStatus(currentUser?.accountStatus)) {
      setUnreadCount(0);
      setUnreadMessagesCount(0);
      return;
    }

    void refreshUnreadCount(currentToken);
    void refreshUnreadMessagesCount(currentToken);

    function handleNotificationsUpdated() {
      const latestToken = readUserToken();
      const latestUser = readUserProfile();

      if (latestToken && latestUser && !getFrontendRole(latestUser, latestToken)) {
        clearSession();
        window.location.replace('/login?frontendOnly=1');
        return;
      }

      setToken(latestToken);
      setUser(latestUser);

      const redirected = redirectBlockedAccountToAccount(pathname, latestUser);

      if (redirected) {
        return;
      }

      if (isBlockedAccountStatus(latestUser?.accountStatus)) {
        setUnreadCount(0);
        setUnreadMessagesCount(0);
        return;
      }

      void refreshUnreadCount(latestToken);
      void refreshUnreadMessagesCount(latestToken);
    }

    window.addEventListener(
      'coligo-notifications-updated',
      handleNotificationsUpdated,
    );

    return () => {
      window.removeEventListener(
        'coligo-notifications-updated',
        handleNotificationsUpdated,
      );
    };
  }, [pathname]);

  function logout() {
    clearSession();
    setToken(null);
    setUser(null);
    setUnreadCount(0);
    setUnreadMessagesCount(0);
    window.location.href = '/login';
  }

  return (
    <header className="app-shell-header">
      <nav className="dashboard-navbar app-shell-navbar">
      <Link href="/" className="dashboard-brand app-shell-brand">
        <span className="dashboard-brand-mark">C</span>

        <span>
          <strong>ColiGo</strong>
          {translatedSubtitle ? <small>{translatedSubtitle}</small> : null}
        </span>
      </Link>

      <div className="dashboard-nav-links app-shell-nav-links">
        {navItems.map((item) => {
          const isNotificationsItem = item.key === 'notifications';
          const isMessagesItem = item.key === 'messages';

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={isNotificationsItem ? t.notifications : undefined}
              title={isNotificationsItem ? t.notifications : undefined}
              className={[
                isActivePath(pathname, item.href)
                  ? 'dashboard-nav-link active'
                  : 'dashboard-nav-link',
                isNotificationsItem ? 'notification-icon-only' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <span className="navbar-icon-wrap">
                <NavbarIcon name={item.icon} />

                {isNotificationsItem && mounted && token && unreadCount > 0 ? (
                  <strong className="nav-notification-badge">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </strong>
                ) : null}

                {isMessagesItem && mounted && token && unreadMessagesCount > 0 ? (
                  <strong className="nav-notification-badge">
                    {unreadMessagesCount > 99 ? '99+' : unreadMessagesCount}
                  </strong>
                ) : null}
              </span>

              {!isNotificationsItem ? (
                <span>{t[item.key as keyof typeof t]}</span>
              ) : null}
            </Link>
          );
        })}
      </div>

      <div className="app-navbar-right-actions">
        {mounted && token ? (
          <button type="button" className="dashboard-logout" onClick={logout}>
            <NavbarIcon name="logout" />
            <span>{t.logout}</span>
          </button>
        ) : (
          <Link className="dashboard-logout" href="/login">
            <NavbarIcon name="logout" />
            <span>{t.login}</span>
          </Link>
        )}
      </div>
      </nav>
    </header>
  );
}
