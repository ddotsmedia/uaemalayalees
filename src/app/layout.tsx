import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { Noto_Sans_Malayalam } from 'next/font/google';

import SiteHeader from '@/components/SiteHeader';
import { LOCALE_COOKIE, DEFAULT_LOCALE, type Locale, resolveLocale } from '@/lib/i18n';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';

import './globals.css';

async function savedLocaleFor(userId: string | null): Promise<Locale> {
  if (!userId) return DEFAULT_LOCALE;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { locale: true } });
  return resolveLocale(user?.locale);
}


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
  icons: {
    icon: '/favicon.ico',
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const cookieLocale = cookieStore.get(LOCALE_COOKIE)?.value;
  const locale = cookieLocale ? resolveLocale(cookieLocale) : await savedLocaleFor(await getViewerId());

  return (
    <html lang={locale} className={malayalamFont.variable} suppressHydrationWarning>
      <body className="bg-bg text-text transition-colors duration-300">
        <SiteHeader locale={locale} />
        {children}
      </body>
    </html>
  );
}
