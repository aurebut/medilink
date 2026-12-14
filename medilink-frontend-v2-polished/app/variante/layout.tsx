import type { ReactNode } from 'react';
import '../brand-tokens.css';
import './variante.css';

export const metadata = {
  title: 'MédiLink — Le remplacement médical, simplifié',
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="fr"><body>{children}</body></html>;
}
