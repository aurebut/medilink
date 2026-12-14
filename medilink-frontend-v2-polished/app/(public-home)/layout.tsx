import type { ReactNode } from 'react';
import '../brand-tokens.css';
import '../variante/variante.css';
import './signature.css';

export { publicMetadata as metadata } from '@/lib/seo';
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#EEF3F8' };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="fr"><body className="signature">{children}</body></html>;
}
