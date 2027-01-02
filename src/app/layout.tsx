import { JsonLd, ORGANIZATION } from '@/lib/seo';
import type { Metadata } from 'next';
import localFont from 'next/font/local';

import PublicOnly from '@/components/PublicOnly';
import SiteHeader from '@/components/SiteHeader';
import ServiceWorker from '@/components/ServiceWorker';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';

import './globals.css';
import AnnouncementBanner from '@/components/AnnouncementBanner';

// Fonts are bundled from npm so the build never depends on downloading them from Google.
const manrope = localFont({
  src: '../../node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2',
  weight: '200 800',
  display: 'swap',
  variable: '--font-manrope',
});

// Malayalam script font. Applied only when the page language is Malayalam.
const malayalamFont = localFont({
  src: '../../node_modules/@fontsource-variable/noto-sans-malayalam/files/noto-sans-malayalam-malayalam-wght-normal.woff2',
  weight: '100 900',
  display: 'swap',
  variable: '--font-malayalam',
});

// Every page reads from Postgres/Redis, so render per request instead of prerendering at build time
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXTAUTH_URL || 'https://uaemalayalees.com'),
  title: 'UAE Malayalees | Professional network for Malayalees in the UAE',
  description: 'Build your profile, connect with Malayalee professionals across the UAE, find mentors and referrals, and discover jobs.',
  openGraph: { siteName: 'UAE Malayalees', type: 'website' },
  manifest: '/manifest.webmanifest',
  other: { 'geo.region': 'AE', 'geo.placename': 'United Arab Emirates' },
  icons: {
    icon: '/icon.svg',
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getRequestLocale();

  return (
    <html lang={locale} className={`${manrope.variable} ${malayalamFont.variable}`} suppressHydrationWarning>
      <body className="bg-bg text-text transition-colors duration-300">
        <JsonLd data={ORGANIZATION} />
        <PublicOnly>
          <AnnouncementBanner />
          <SiteHeader locale={locale} />
        </PublicOnly>
        <ServiceWorker />
        {children}
        <PublicOnly><footer className="mt-12 border-t border-border print:hidden">
          <div className="container-content flex flex-wrap items-center justify-between gap-3 py-6 text-sm text-text-secondary">
            <span>{t(locale, 'footer.tagline')}</span>
            <nav aria-label="Legal" className="flex flex-wrap gap-4">
              <a href="/about" className="hover:text-primary">About</a>
              <a href="/businesses" className="hover:text-primary">{t(locale, 'nav.businesses')}</a>
              <a href="/privacy" className="hover:text-primary">Privacy</a>
              <a href="/contact" className="hover:text-primary">Contact</a>
              <a href="/terms" className="hover:text-primary">Terms</a>
              <a href="/guidelines" className="hover:text-primary">Guidelines</a>
              <a href="/settings/account" className="hover:text-primary">{t(locale, 'account.title')}</a>
            </nav>
          </div>
        </footer></PublicOnly>
      </body>
    </html>
  );
}
