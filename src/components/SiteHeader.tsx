import Link from 'next/link';
import LanguageToggle from '@/components/LanguageToggle';
import { t, type Locale } from '@/lib/i18n';

const NAV = [
  { href: '/', key: 'nav.home' },
  { href: '/browse', key: 'nav.browse' },
  { href: '/discover', key: 'nav.discover' },
  { href: '/feed', key: 'nav.feed' },
  { href: '/connections', key: 'nav.connections' },
  { href: '/search', key: 'nav.search' },
  { href: '/jobs', key: 'nav.jobs' },
] as const;

export default function SiteHeader({ locale }: { locale: Locale }) {
  return (
    <header className="border-b border-border bg-bg">
      <div className="container-content flex flex-wrap items-center justify-between gap-3 py-3">
        <Link href="/" className="font-semibold text-primary">
          UAE Malayalees
        </Link>
        <nav aria-label="Main" className="flex flex-wrap items-center gap-3 text-sm">
          {NAV.map(item => (
            <Link key={item.href} href={item.href} className="text-text hover:text-primary">
              {t(locale, item.key)}
            </Link>
          ))}
          <LanguageToggle locale={locale} />
        </nav>
      </div>
    </header>
  );
}
