import type { Metadata } from 'next';

export const SITE_URL = 'https://medilink-web.com';
export const EDITORIAL_DATE = '2026-09-08';
export const isPreview = process.env.VERCEL_ENV === 'preview';

export const publicMetadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'Mely — Remplacement médical', template: '%s — Mely' },
  applicationName: 'Mely',
  icons: { icon: '/favicon.svg' },
  robots: { index: !isPreview, follow: true, googleBot: { index: !isPreview, follow: true, 'max-image-preview': 'large' } },
};

export function pageMetadata(title: string, description: string, path: string): Metadata {
  return {
    title: { absolute: `${title} — Mely` },
    description,
    alternates: { canonical: path },
    openGraph: {
      title: `${title} — Mely`, description, url: path,
      type: 'website', siteName: 'Mely', locale: 'fr_FR',
      images: [{ url: '/landing-assets/seo-social.jpg', width: 1200, height: 630, alt: 'Mely — Préparer ses remplacements médicaux' }],
    },
    twitter: { card: 'summary_large_image', title: `${title} — Mely`, description, images: ['/landing-assets/seo-social.jpg'] },
  };
}

export function jsonLd(value: unknown) {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}
