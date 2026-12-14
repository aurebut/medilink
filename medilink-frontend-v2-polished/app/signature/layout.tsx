import type { ReactNode } from 'react';
import '../brand-tokens.css';
import '../variante/variante.css';
import './signature.css';

export const metadata = {
  title: 'MédiLink — Remplacements en médecine générale',
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="fr"><body className="signature">{children}</body></html>;
}
