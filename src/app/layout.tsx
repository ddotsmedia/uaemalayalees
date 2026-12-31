import type { Metadata } from 'next';
import { Manrope, Noto_Sans_Malayalam } from 'next/font/google';

import SiteHeader from '@/components/SiteHeader';
import ServiceWorker from '@/components/ServiceWorker';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';

import './globals.css';
import AnnouncementBanner from '@/components/AnnouncementBanner';

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-manrope',
});

// Malayalam script font. Loaded for every page; applied only when the page language is Malayalam.
const malayalamFont = Noto_Sans_Malayalam({
  subsets: ['malayalam'],
  weight: ['400', '500', '700'],
  display: 'swap',
  variable: '--font-malayalam',
});

// Every page reads from Postgres/Redis, so render per request instead of prerendering at build time
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'UAE Malayalees - Connect with Malayalees in UAE',
  description: 'Discover and connect with Malayalee individuals and businesses across UAE',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: '/favicon.ico',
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
        <AnnouncementBanner />
        <SiteHeader locale={locale} />
        <ServiceWorker />
        {children}
        <footer className="mt-12 border-t border-border print:hidden">
          <div className="container-content flex flex-wrap items-center justify-between gap-3 py-6 text-sm text-text-secondary">
            <span>{t(locale, 'footer.tagline')}</span>
            <nav aria-label="Legal" className="flex flex-wrap gap-4">
              <a href="/privacy" className="hover:text-primary">Privacy</a>
              <a href="/contact" className="hover:text-primary">Contact</a>
              <a href="/terms" className="hover:text-primary">Terms</a>
              <a href="/guidelines" className="hover:text-primary">Guidelines</a>
              <a href="/settings/account" className="hover:text-primary">{t(locale, 'account.title')}</a>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
