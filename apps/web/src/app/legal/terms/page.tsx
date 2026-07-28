import { redirect } from 'next/navigation';

// Le cadre légal ColiTrip est un document unique : cette entrée ouvre la section
// « Conditions d'utilisation » du document consolidé.
export default function LegalTermsPage() {
  redirect('/legal#article-1');
}
