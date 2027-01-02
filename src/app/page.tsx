import Faq from '@/components/Faq';
import { pageMeta } from '@/lib/seo';
import Link from 'next/link';
import { prisma } from '@/lib/db';
import { getRequestLocale } from '@/lib/locale-server';
import { getViewerId } from '@/lib/session';
import { t } from '@/lib/i18n';
import { emirateName } from '@/lib/community';
import { EMIRATES } from '@/lib/constants';
import { formatWhen } from '@/lib/format-date';
import { openJobWhere } from '@/lib/jobs';
import { Card } from '@/components/ui';
import SearchHero from '@/components/business/SearchHero';
import CategoryDirectory from '@/components/business/CategoryDirectory';

export const metadata = {
  ...pageMeta('Professional network for Malayalees in the UAE', 'Build your profile, connect with Malayalee professionals across the UAE, find mentors and referrals, and discover jobs.', '/'),
};

const FEATURES = [
  { key: 'profile', href: '/settings/profile', icon: '🪪' },
  { key: 'people', href: '/search', icon: '🔎' },
  { key: 'connect', href: '/network', icon: '🤝' },
  { key: 'mentors', href: '/mentors', icon: '🎓' },
  { key: 'jobs', href: '/jobs', icon: '💼' },
  { key: 'groups', href: '/groups', icon: '👥' },
  { key: 'businesses', href: '/businesses', icon: '🏢' },
] as const;

export default async function Home() {
  const [heroRow, locale, viewerId, jobs, events] = await Promise.all([
    prisma.pageContent.findUnique({ where: { key: 'home-hero' }, select: { titleEn: true, titleMl: true, bodyEn: true, bodyMl: true } }).catch(() => null),
    getRequestLocale(),
    getViewerId(),
    prisma.job.findMany({ where: openJobWhere(), select: { id: true, title: true, company: true, emirate: true }, orderBy: { createdAt: 'desc' }, take: 3 }),
    prisma.event.findMany({ where: { startsAt: { gte: new Date() } }, select: { id: true, title: true, emirate: true, startsAt: true }, orderBy: { startsAt: 'asc' }, take: 3 }),
  ]);
  const title = locale === 'ml' && heroRow?.titleMl ? heroRow.titleMl : heroRow?.titleEn ?? t(locale, 'home.heroTitle');
  const lead = locale === 'ml' && heroRow?.bodyMl ? heroRow.bodyMl : heroRow?.bodyEn ?? t(locale, 'home.heroLead');

  return (
    <main className="space-y-14 pb-14">
      <section className="bg-deep text-white">
        <div className="container-content py-14 text-center md:py-24">
          <p className="inline-block rounded-full bg-accent px-4 py-1 text-sm font-semibold text-accent-text">{t(locale, 'home.eyebrow')}</p>
          <h1 className="mx-auto mt-5 max-w-3xl text-3xl font-bold leading-tight md:text-5xl">{title}</h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg opacity-90">{lead}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href={viewerId ? '/network' : '/auth/signin'} className="btn-accent min-h-[44px] px-6 py-3 text-base">{t(locale, viewerId ? 'home.openNetwork' : 'home.join')}</Link>
            <Link href={viewerId ? '/feed' : '/search'} className="inline-flex min-h-[44px] items-center rounded-xl border border-white px-6 py-3 font-semibold">{t(locale, viewerId ? 'home.openFeed' : 'home.findPeople')}</Link>
          </div>
        </div>
      </section>

      <div className="container-content">
        <SearchHero level="h2" title="Looking for a Malayali business?" />
      </div>

      <section className="container-content space-y-5" aria-labelledby="home-features">
        <h2 id="home-features" className="text-center text-2xl font-bold text-deep">{t(locale, 'home.featuresTitle')}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(f => (
            <Link key={f.key} href={f.href} className="card block hover:border-primary">
              <span className="text-2xl" aria-hidden="true">{f.icon}</span>
              <h3 className="mt-2 font-semibold text-deep">{t(locale, `home.${f.key}Title`)}</h3>
              <p className="mt-1 text-sm text-text-secondary">{t(locale, `home.${f.key}Text`)}</p>
            </Link>
          ))}
        </div>
      </section>

      {!viewerId && (
        <section className="container-content space-y-5" aria-labelledby="home-how">
          <h2 id="home-how" className="text-center text-2xl font-bold text-deep">{t(locale, 'home.howTitle')}</h2>
          <ol className="grid gap-4 md:grid-cols-3">
            {[1, 2, 3].map(n => (
              <li key={n} className="card">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-soft font-bold text-primary">{n}</span>
                <h3 className="mt-2 font-semibold">{t(locale, `home.step${n}Title`)}</h3>
                <p className="mt-1 text-sm text-text-secondary">{t(locale, `home.step${n}Text`)}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="container-content space-y-4 text-center" aria-labelledby="home-emirates">
        <h2 id="home-emirates" className="text-2xl font-bold text-deep">{t(locale, 'home.emiratesTitle')}</h2>
        <ul className="flex flex-wrap justify-center gap-3">
          {EMIRATES.map(e => <li key={e.slug}><Link href={`/emirates/${e.slug}`} className="card inline-block px-5 py-3 font-medium hover:border-primary">{e.name}</Link></li>)}
        </ul>
      </section>

      <section className="container-content space-y-4" aria-labelledby="home-business-categories">
        <h2 id="home-business-categories" className="text-center text-2xl font-bold text-deep">{t(locale, 'home.businessCategoriesTitle')}</h2>
        <CategoryDirectory onlyUsed />
      </section>

      {!viewerId && <div className="container-content"><Faq locale={locale} /></div>}

      {/* Latest items appear only when there is something to show */}
      {(jobs.length > 0 || events.length > 0) && (
        <div className="container-content grid gap-8 md:grid-cols-2">
          {jobs.length > 0 && (
            <section className="space-y-3" aria-labelledby="home-jobs">
              <div className="flex items-center justify-between">
                <h2 id="home-jobs" className="text-xl font-semibold text-deep">{t(locale, 'home.latestJobs')}</h2>
                <Link href="/jobs" className="text-sm font-medium text-primary">{t(locale, 'home.seeAll')}</Link>
              </div>
              {jobs.map(j => <Card key={j.id}><Link href={`/jobs/${j.id}`} className="font-medium text-primary">{j.title}</Link><p className="text-sm text-text-secondary">{j.company} · {emirateName(j.emirate)}</p></Card>)}
            </section>
          )}
          {events.length > 0 && (
            <section className="space-y-3" aria-labelledby="home-events">
              <div className="flex items-center justify-between">
                <h2 id="home-events" className="text-xl font-semibold text-deep">{t(locale, 'home.latestEvents')}</h2>
                <Link href="/events" className="text-sm font-medium text-primary">{t(locale, 'home.seeAll')}</Link>
              </div>
              {events.map(e => <Card key={e.id}><Link href={`/events#${e.id}`} className="font-medium text-primary">{e.title}</Link><p className="text-sm text-text-secondary">{formatWhen(e.startsAt, locale)} · {emirateName(e.emirate)}</p></Card>)}
            </section>
          )}
        </div>
      )}
    </main>
  );
}
