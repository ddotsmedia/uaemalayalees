'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import LanguageToggle from '@/components/LanguageToggle';
import { t, type Locale } from '@/lib/i18n';

const ITEMS = [
  { href: '/', key: 'nav.home' },
  { href: '/feed', key: 'nav.feed' },
  { href: '/network', key: 'nav.network' },
  { href: '/businesses', key: 'nav.businesses' },
  { href: '/groups', key: 'nav.groups' },
  { href: '/events', key: 'nav.events' },
  { href: '/jobs', key: 'nav.jobs' },
  { href: '/search', key: 'nav.search' },
] as const;

// Visitors see only pages they can open without signing in.
const GUEST_ITEMS = [
  { href: '/', key: 'nav.home' },
  { href: '/search', key: 'nav.findPeople' },
  { href: '/businesses', key: 'nav.businesses' },
  { href: '/jobs', key: 'nav.jobs' },
  { href: '/groups', key: 'nav.groups' },
  { href: '/events', key: 'nav.events' },
] as const;

function isActive(pathname: string, href: string) {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}

function Badge({ n }: { n: number }) {
  return <span className="ml-1 rounded-full bg-accent px-2 text-xs font-semibold text-accent-text">{n > 99 ? '99+' : n}</span>;
}

export default function HeaderNav({ locale, signedIn, isAdmin, alertCount, messageCount }: { locale: Locale; signedIn: boolean; isAdmin: boolean; alertCount: number; messageCount: number }) {
  const pathname = usePathname() || '/';
  const items = signedIn ? ITEMS : GUEST_ITEMS;
  const [open, setOpenState] = useState(false);
  // Kept in session storage so the menu stays open when the language changes (the page refreshes).
  useEffect(() => {
    try { setOpenState(sessionStorage.getItem('uam-menu') === '1'); } catch { /* storage unavailable */ }
  }, []);
  const setOpen = (v: boolean) => {
    setOpenState(v);
    try { sessionStorage.setItem('uam-menu', v ? '1' : '0'); } catch { /* storage unavailable */ }
  };

  const linkClass = (href: string) =>
    `inline-flex min-h-[44px] items-center whitespace-nowrap rounded-lg px-2.5 text-sm font-medium ${
      isActive(pathname, href) ? 'bg-soft text-primary' : 'text-text hover:text-primary'
    }`;

  const account = signedIn ? (
    <>
      <Link href="/settings/profile" className={linkClass('/settings/profile')} onClick={() => setOpen(false)}>{t(locale, 'nav.profile')}</Link>
      <Link href="/messages" className={linkClass('/messages')} onClick={() => setOpen(false)}>{t(locale, 'nav.messages')}{messageCount > 0 && <Badge n={messageCount} />}</Link>
      <Link href="/alerts" className={linkClass('/alerts')} onClick={() => setOpen(false)}>{t(locale, 'nav.alerts')}{alertCount > 0 && <Badge n={alertCount} />}</Link>
      {isAdmin && <Link href="/admin/moderation" className={linkClass('/admin')} onClick={() => setOpen(false)}>{t(locale, 'nav.admin')}</Link>}
    </>
  ) : (
    <Link href="/auth/signin" className="btn-primary px-4 py-2 text-sm" onClick={() => setOpen(false)}>{t(locale, 'nav.signIn')}</Link>
  );

  return (
    <div className="container-content flex items-center justify-between gap-3 py-3">
      <Link href="/" className="whitespace-nowrap leading-tight">
        <span className="block text-lg font-bold text-deep">UAE Malayalees</span>
        <span className="block text-xs text-text-secondary">{t(locale, 'nav.tagline')}</span>
      </Link>

      <nav aria-label="Main" className="hidden items-center gap-0.5 xl:flex">
        {items.map(i => (
          <Link key={i.href} href={i.href} className={linkClass(i.href)} aria-current={isActive(pathname, i.href) ? 'page' : undefined}>
            {t(locale, i.key)}
          </Link>
        ))}
        <span className="mx-2 h-6 w-px bg-border" aria-hidden="true" />
        <LanguageToggle locale={locale} />
        <span className="ml-2 flex items-center gap-1">{account}</span>
      </nav>

      <Link href="/businesses" className="btn-primary ml-auto inline-flex min-h-[44px] items-center px-3 text-sm xl:hidden" onClick={() => setOpen(false)}>{t(locale, 'nav.businesses')}</Link>
      <button
        type="button"
        className="btn-secondary px-4 py-2 text-sm xl:hidden"
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => setOpen(!open)}
      >
        {t(locale, 'nav.menu')}
      </button>

      {open && (
        <nav id="mobile-menu" aria-label="Main menu" className="absolute left-0 right-0 top-full z-20 border-b border-border bg-card p-4 shadow-md xl:hidden">
          <div className="flex flex-col gap-1">
            {items.map(i => (
              <Link key={i.href} href={i.href} className={linkClass(i.href)} onClick={() => setOpen(false)}>{t(locale, i.key)}</Link>
            ))}
            {account}
            <div className="pt-2"><LanguageToggle locale={locale} /></div>
          </div>
        </nav>
      )}
    </div>
  );
}
