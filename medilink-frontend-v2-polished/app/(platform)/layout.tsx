import type { Metadata, Viewport } from 'next';
import '../brand-tokens.css';
import '../globals.css';
import '../workspace-navigation.css';
import '../workspace-design.css';
import '../workspace-collections.css';
import '../workspace-details.css';
import '../workspace-messages.css';
import '../replacement-dossier.css';
import '../workspace-overview.css';
import '../mission-views.css';
import '../platform-signature.css';
import { AuthProvider } from '@/components/AuthProvider';

export const metadata: Metadata = {
  robots: { index: false, follow: true },
  title: 'Mely — Missions médicales courtes',
  description:
    'Mely centralise les missions courtes, candidatures, documents et suivi des rétrocessions entre établissements et professionnels de santé.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
