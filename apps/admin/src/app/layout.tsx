import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'ColiTrip Admin', description: 'Operational administration dashboard for the ColiTrip marketplace.' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
