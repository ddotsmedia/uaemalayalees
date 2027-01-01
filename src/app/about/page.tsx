import Link from 'next/link';
import Faq from '@/components/Faq';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import { EMIRATES } from '@/lib/constants';
import { breadcrumbs, JsonLd, pageMeta } from '@/lib/seo';

export const metadata = pageMeta('About', 'What UAE Malayalees is, who it is for and how to join the professional network for Malayalees in the UAE.', '/about');

export default async function AboutPage() {
  const locale = await getRequestLocale();
  return (
    <main className="container-content space-y-8 py-8">
      <header className="mx-auto max-w-3xl space-y-3">
        <h1 className="text-3xl font-bold text-deep">{t(locale, 'faq.aboutTitle')}</h1>
        <p className="text-lg">{t(locale, 'faq.a1')}</p>
      </header>
      <Faq locale={locale} />
      <nav aria-label={t(locale, 'home.emiratesTitle')} className="flex flex-wrap justify-center gap-3">
        {EMIRATES.map(e => <Link key={e.slug} href={`/emirates/${e.slug}`} className="badge">{e.name}</Link>)}
      </nav>
      <JsonLd data={breadcrumbs([['Home', '/'], ['About', '/about']])} />
    </main>
  );
}
