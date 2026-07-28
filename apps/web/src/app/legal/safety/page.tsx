import { redirect } from 'next/navigation';

// Le cadre légal ColiTrip est un document unique : cette entrée ouvre la section
// « Règles de sécurité et objets interdits » du document consolidé.
export default function LegalSafetyPage() {
  redirect('/legal#article-8');
}
