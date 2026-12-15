import type { ReactNode } from 'react';
import '../brand-tokens.css';
import './variante.css';
import '../(public-home)/signature.css';

export const metadata = {
  title: 'Mely — Le remplacement médical, simplifié',
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="fr"><body className="signature">{children}</body></html>;
}
