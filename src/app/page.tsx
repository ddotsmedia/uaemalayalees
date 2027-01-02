import Faq from '@/components/Faq';
import { pageMeta } from '@/lib/seo';
import Link from 'next/link';
import { prisma } from '@/lib/db';
import { getRequestLocale } from '@/lib/locale-server';
import { getViewerId } from '@/lib/session';
import { t } from '@/lib/i18n';
import { emirateName } from '@/lib/community';
import { BUSINESS_CATEGORIES, EMIRATES } from '@/lib/constants';
import { formatWhen } from '@/lib/format-date';
import { openJobWhere } from '@/lib/jobs';
import { Card } from '@/components/ui';
import { toneFor } from '@/components/business/sector';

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

const HOME_CATEGORIES = BUSINESS_CATEGORIES.filter(c => ['food-grocery', 'healthcare', 'it', 'construction', 'travel', 'recruitment', 'education', 'retail'].includes(c.slug));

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
    <main className="space-y-10 pb-14">
      <section className="bg-deep text-white">
        <div className="container-content py-6 text-center md:py-20">
          <p className="inline-block rounded-full bg-accent px-4 py-1 text-xs font-semibold text-accent-text md:text-sm">{t(locale, 'home.eyebrow')}</p>
          <h1 className="mx-auto mt-3 max-w-3xl text-2xl font-bold leading-tight md:text-5xl">{title}</h1>
          <p className="mx-auto mt-3 hidden max-w-2xl text-lg opacity-90 md:block">{lead}</p>
          <form action="/businesses" method="get" role="search" className="mx-auto mt-4 flex max-w-xl gap-2">
            <input name="q" maxLength={80} aria-label="Find a business" placeholder={t(locale, 'home.businessSearch')} className="min-h-[48px] w-full min-w-0 rounded-xl border-0 bg-white px-4 text-base text-[#10231f]" />
            <button type="submit" className="btn-accent min-h-[48px] px-5">{t(locale, 'network.search')}</button>
          </form>
          <div className="mx-auto mt-3 grid max-w-xl grid-cols-2 gap-2">
            <Link href={viewerId ? '/network' : '/auth/signin'} className="col-span-2 inline-flex min-h-[48px] items-center justify-center rounded-xl bg-white px-4 font-semibold text-[#0f3d37]">{t(locale, viewerId ? 'home.openNetwork' : 'home.join')}</Link>
            <Link href={viewerId ? '/feed' : '/search'} className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-white px-3 text-sm font-semibold">{t(locale, viewerId ? 'home.openFeed' : 'home.findPeople')}</Link>
            <Link href="/businesses" className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-white px-3 text-sm font-semibold">{t(locale, 'home.businessesTitle')}</Link>
          </div>
        </div>
      </section>

      <section className="container-content space-y-3" aria-labelledby="home-business-categories">
        <div className="flex items-center justify-between gap-3">
          <h2 id="home-business-categories" className="text-xl font-bold text-deep">{t(locale, 'home.businessCategoriesTitle')}</h2>
          <Link href="/businesses" className="inline-flex min-h-[44px] items-center text-sm font-semibold text-primary">{t(locale, 'home.seeAll')}</Link>
        </div>
        <ul className="grid grid-cols-4 gap-2 md:grid-cols-8">
          {HOME_CATEGORIES.map(c => (
            <li key={c.slug}>
              <Link href={`/businesses/category/${c.slug}`} className="card flex h-full flex-col items-center gap-2 !p-2 text-center hover:border-primary">
                <span aria-hidden="true" className={`flex h-12 w-12 items-center justify-center rounded-xl text-2xl ${toneFor(c.slug)}`}>{c.icon}</span>
                <span className="text-xs font-medium leading-tight">{c.name.split(' & ')[0]}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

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
