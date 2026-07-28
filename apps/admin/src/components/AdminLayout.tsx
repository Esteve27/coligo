'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  API_URL,
  AUTH_CHANGED_EVENT,
  clearSavedToken,
  getSavedToken,
} from '../lib/api';

const navigation = [
  { label: 'Tableau de bord', href: '/' },
  { label: 'Utilisateurs', href: '/users' },
  { label: 'Statistiques', href: '/statistics' },
  { label: 'Réservations', href: '/bookings' },
  { label: 'Colis', href: '/parcels' },
  { label: 'Trajets', href: '/trips' },
  { label: 'KYC', href: '/kyc' },
  { label: 'Litiges', href: '/disputes' },
  { label: 'Paiements', href: '/payments' },
  { label: 'Reversements', href: '/payouts' },
  { label: 'Modération messages', href: '/message-reports' },
  { label: 'Modération comptes', href: '/account-moderation' },
  { label: 'Centre de risques', href: '/risk-center' },
  { label: 'Support', href: '/support' },
  { label: 'E-mails', href: '/emails' },
  { label: 'Journal d’audit', href: '/audit-logs' },
];

// Affiche l'hôte réel de l'API (dérivé de NEXT_PUBLIC_API_URL) plutôt qu'une
// valeur codée en dur — correct en dev comme en staging/prod.
const apiHostLabel = (() => {
  try {
    return new URL(API_URL).host;
  } catch {
    return API_URL;
  }
})();

export function AdminLayout({
  title,
  subtitle,
  children,
  requireAuth = true,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  requireAuth?: boolean;
}) {
  const pathname = usePathname();
  const [hasToken, setHasToken] = useState(false);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    function syncAuthState() {
      const token = getSavedToken();

      setHasToken(Boolean(token));
      setIsReady(true);
    }

    syncAuthState();

    window.addEventListener(AUTH_CHANGED_EVENT, syncAuthState);
    window.addEventListener('storage', syncAuthState);

    return () => {
      window.removeEventListener(AUTH_CHANGED_EVENT, syncAuthState);
      window.removeEventListener('storage', syncAuthState);
    };
  }, []);

  function logout() {
    clearSavedToken();
    window.location.href = '/';
  }

  const isLocked = isReady && requireAuth && !hasToken;

  return (
    <main className="admin-app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">C</div>
          <div>
            <strong>ColiTrip</strong>
            <span>Administration</span>
          </div>
        </div>

        <nav className="nav">
          {navigation.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== '/' && pathname.startsWith(item.href));

            return (
              <Link
                key={item.href}
                href={item.href}
                className={active ? 'nav-link active' : 'nav-link'}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <span>API connectée</span>
          <strong>{API_URL}</strong>

          {hasToken ? (
            <button className="logout-button" onClick={logout}>
              Déconnexion
            </button>
          ) : (
            <Link href="/" className="login-link">
              Connexion
            </Link>
          )}
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div>
            <span className="eyebrow">ColiTrip Admin</span>
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </div>

          <div className="topbar-badge">
            <span>Serveur API</span>
            <strong>{apiHostLabel}</strong>
          </div>
        </header>

        {!isReady ? (
          <section className="card locked-card">
            <h2>Chargement...</h2>
            <p>Vérification de la session administrateur.</p>
          </section>
        ) : isLocked ? (
          <section className="card locked-card">
            <span className="locked-icon">🔒</span>
            <h2>Accès administrateur requis</h2>
            <p>
              Vous devez vous connecter avec un token administrateur valide avant d’accéder à cette page.
            </p>

            <Link href="/" className="btn primary locked-link">
              Retour au dashboard
            </Link>
          </section>
        ) : (
          children
        )}
      </section>
    </main>
  );
}