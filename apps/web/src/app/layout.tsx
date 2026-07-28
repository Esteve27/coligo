import './globals.css';
import type { Metadata } from 'next';
import GlobalLanguageTranslator from '../components/GlobalLanguageTranslator';
import AiSupportFloatingMount from '../components/AiSupportFloatingMount';

export const metadata: Metadata = {
  title: 'ColiTrip — Livraison collaborative',
  description: 'Plateforme de livraison collaborative entre expéditeurs et voyageurs.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" data-coligo-language="fr">
      <body>
        <GlobalLanguageTranslator />
        {children}
        <AiSupportFloatingMount />
      </body>
    </html>
  );
}

