/* eslint-disable @next/next/no-html-link-for-pages -- Each public journey uses an isolated root layout. */
/* eslint-disable @next/next/no-head-element -- Shared App Router root document. */
import { HospitalIcon } from '@phosphor-icons/react/dist/ssr/Hospital';
import { StethoscopeIcon } from '@phosphor-icons/react/dist/ssr/Stethoscope';
import type { ReactNode } from 'react';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import Script from 'next/script';
import { MelyBrand } from '@/components/MelyBrand';
import { audiences, footerLinks, journeys } from '@/content/landing-shell';
import '@/app/brand-tokens.css';
import '@/app/public-signature.css';

export type PublicVariant = keyof typeof journeys | 'pricing' | 'guides';
const homeStyles = ['main', 'mobile', 'hero', 'theme', 'previews', 'process', 'workspace', 'continuity', 'testimonials'];

function PublicNavigation({ variant }: { variant: PublicVariant }) {
  const local = variant === 'candidate' || variant === 'establishment' ? journeys[variant] : null;
  const links = local || [audiences[0], [audiences[1][0], variant === 'guides' ? 'Cabinet médical' : 'Cabinet / médecin installé'], ['/tarifs', 'Tarifs']];
  const mobile = variant === 'establishment'
    ? [...links.slice(0, 2), ['#documents', 'Les documents'], ['#paiement', 'La rétrocession'], links[2]]
    : links;
  const action = variant === 'guides'
    ? { href: '/register?type=candidate', text: 'Créer mon profil' }
    : { href: '/demo', text: 'Demander une démo' };
  const navLink = ([url, label]: string[]) => <a key={url} href={url} aria-current={variant === 'pricing' && url === '/tarifs' ? 'page' : undefined}>{label}</a>;
  return <nav id="site-nav" aria-label="Navigation principale">
    <a href="/" aria-label="Mely — Accueil"><MelyBrand /></a>
    <div className="site-sections">
      {links.map(navLink)}
      <a href="/guides" data-guides-link="desktop" aria-current={variant === 'guides' ? 'page' : undefined}>Guides pratiques</a>
    </div>
    {local && <div className="site-audiences" aria-label="Choisir un parcours">
      {audiences.map(([url, label], index) => <a key={url} href={url} aria-current={index === (variant === 'candidate' ? 0 : 1) ? 'page' : undefined}>
        {index === 0 ? <StethoscopeIcon weight="duotone" aria-hidden /> : <HospitalIcon weight="duotone" aria-hidden />}
        {label}
      </a>)}
    </div>}
    <a className="site-login" href="/login">Se connecter</a>
    <a className="btn btn-primary" href={action.href}>{action.text}<ArrowUpRight size={17} aria-hidden="true" /></a>
    <button type="button" className="nav-mobile-toggle" aria-expanded="false" aria-controls="mobileNavigation">
      <span className="sr-only">Ouvrir le menu</span><Menu aria-hidden="true" /><X aria-hidden="true" />
    </button>
    <div id="mobileNavigation" className="nav-mobile-panel">
      {mobile.map(navLink)}
      {local && <a href="#faq">Questions fréquentes</a>}
      {variant === 'candidate' && <a href={audiences[1][0]}><HospitalIcon weight="duotone" aria-hidden />Je cherche un remplaçant</a>}
      {variant === 'establishment' && <a href={audiences[0][0]}><StethoscopeIcon weight="duotone" aria-hidden />Je cherche une mission</a>}
      <a href="/guides" data-guides-link="mobile">Guides pratiques</a>
      <a href="/login">Se connecter</a>
    </div>
  </nav>;
}

function PublicFooter({ variant }: { variant: PublicVariant }) {
  const groups = variant === 'guides' || variant === 'pricing' ? footerLinks[variant] : [
    { title: 'Votre parcours', links: [...journeys[variant], ['#faq', 'Questions fréquentes']] },
    ...footerLinks.persona,
  ];
  return <footer id="site-footer">
    <div className="site-footer-grid">
      <div><a href="/" aria-label="Mely — Accueil"><MelyBrand /></a>
        <p>{variant === 'guides' ? 'Médecins remplaçants et cabinets : préparez vos remplacements en médecine générale, partout en France.' : 'Mely réunit médecins remplaçants et cabinets pour trouver, préparer et suivre leurs remplacements.'}</p>
      </div>
      {groups.map(({ title, links }) => <div key={title}>
        <h2>{title}</h2>
        {links.map(([href, text]) => <a key={text} href={href}>{text}</a>)}
      </div>)}
    </div>
    <div className="site-copyright"><span>© 2026 Mely</span><span>Remplacements médicaux · France</span></div>
  </footer>;
}

export function PublicDocument({ variant, children }: { variant: PublicVariant; children: ReactNode }) {
  const persona = variant === 'candidate' || variant === 'establishment';
  const styles = persona ? ['persona', 'mobile'] : variant === 'pricing' ? homeStyles : ['main', 'mobile'];
  const bodyClass = persona ? `persona-page ${variant}` : variant === 'pricing' ? 'landing-home pricing-page' : 'guides-page';
  return <html lang="fr"><head>
    {['special', ...styles, 'icons', ...(variant === 'guides' ? ['seo'] : [])].map(name => <link key={name} rel="stylesheet" href={`/landing-${name}.css`} />)}
  </head><body className={bodyClass}>
    <a className="site-skip" href="#main-content">Aller au contenu</a>
    <PublicNavigation variant={variant} />
    {children}
    <PublicFooter variant={variant} />
    {persona && <Script src="/landing-special.js" strategy="afterInteractive" />}
    <Script src="/landing-main.js" strategy="afterInteractive" />
  </body></html>;
}
