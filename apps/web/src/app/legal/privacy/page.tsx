import { redirect } from 'next/navigation';

// Le cadre légal ColiTrip est un document unique : cette entrée ouvre la section
// « Politique de confidentialité » du document consolidé.
export default function LegalPrivacyPage() {
  redirect('/legal#article-16');
}
