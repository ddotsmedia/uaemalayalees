import Link from 'next/link';
import { prisma } from '@/lib/db';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import { emirateName } from '@/lib/community';
import { formatWhen } from '@/lib/format-date';
import { Card, EmptyState } from '@/components/ui';

export default async function Home() {
  const heroRow = await prisma.pageContent.findUnique({ where: { key: 'home-hero' }, select: { titleEn: true, titleMl: true, bodyEn: true, bodyMl: true } }).catch(() => null);
  const locale = await getRequestLocale();
  const [jobs, events] = await Promise.all([
    prisma.job.findMany({
      where: { status: 'OPEN' },
      select: { id: true, title: true, company: true, emirate: true },
      orderBy: { createdAt: 'desc' },
      take: 3,
    }),
    prisma.event.findMany({
      where: { startsAt: { gte: new Date() } },
      select: { id: true, title: true, emirate: true, startsAt: true },
      orderBy: { startsAt: 'asc' },
      take: 3,
    }),
  ]);

  const tiles = [
    { href: '/community', title: t(locale, 'home.tileCommunity'), text: t(locale, 'home.tileCommunityText') },
    { href: '/jobs', title: t(locale, 'home.tileJobs'), text: t(locale, 'home.tileJobsText') },
    { href: '/events', title: t(locale, 'home.tileEvents'), text: t(locale, 'home.tileEventsText') },
    { href: '/calendar', title: t(locale, 'home.tileCalendar'), text: t(locale, 'home.tileCalendarText') },
  ];

  return (
    <main className="space-y-10 pb-10">
      <section className="bg-deep text-white">
        <div className="container-content py-14 md:py-20">
          <h1 className="max-w-2xl text-3xl font-bold leading-tight md:text-5xl">{locale === 'ml' && heroRow?.titleMl ? heroRow.titleMl : heroRow?.titleEn ?? t(locale, 'home.heroTitle')}</h1>
          <p className="mt-4 max-w-xl text-lg opacity-90">{locale === 'ml' && heroRow?.bodyMl ? heroRow.bodyMl : heroRow?.bodyEn ?? t(locale, 'home.heroLead')}</p>
          <div className="mt-8">
            <Link href="/auth/signin" className="btn-accent min-h-[44px] px-6 py-3 text-base">{t(locale, 'home.join')}</Link>
          </div>
        </div>
      </section>

      <section className="container-content space-y-4" aria-labelledby="home-tiles">
        <h2 id="home-tiles" className="text-xl font-semibold text-deep">{t(locale, 'home.tilesTitle')}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {tiles.map(tile => (
            <Link key={tile.href} href={tile.href} className="card block hover:border-primary">
              <p className="font-semibold text-deep">{tile.title}</p>
              <p className="mt-1 text-sm text-text-secondary">{tile.text}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="container-content grid gap-8 md:grid-cols-2">
        <div className="space-y-3" aria-labelledby="home-jobs">
          <div className="flex items-center justify-between">
            <h2 id="home-jobs" className="text-xl font-semibold text-deep">{t(locale, 'home.latestJobs')}</h2>
            <Link href="/jobs" className="text-sm font-medium text-primary">{t(locale, 'home.seeAll')}</Link>
          </div>
          {jobs.length === 0 ? (
            <EmptyState title={t(locale, 'jobs.noJobs')} text={t(locale, 'jobs.post')} action={{ href: '/jobs', label: t(locale, 'home.seeAll') }} />
          ) : (
            <ul className="space-y-3">
              {jobs.map(j => (
                <li key={j.id}>
                  <Card>
                    <Link href={`/jobs/${j.id}`} className="font-medium text-primary">{j.title}</Link>
                    <p className="text-sm text-text-secondary">{j.company} · {emirateName(j.emirate)}</p>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-3" aria-labelledby="home-events">
          <div className="flex items-center justify-between">
            <h2 id="home-events" className="text-xl font-semibold text-deep">{t(locale, 'home.latestEvents')}</h2>
            <Link href="/events" className="text-sm font-medium text-primary">{t(locale, 'home.seeAll')}</Link>
          </div>
          {events.length === 0 ? (
            <EmptyState title={t(locale, 'community.noEvents')} text={t(locale, 'community.createEvent')} action={{ href: '/events', label: t(locale, 'home.seeAll') }} />
          ) : (
            <ul className="space-y-3">
              {events.map(e => (
                <li key={e.id}>
                  <Card>
                    <Link href={`/events#${e.id}`} className="font-medium text-primary">{e.title}</Link>
                    <p className="text-sm text-text-secondary">{formatWhen(e.startsAt, locale)} · {emirateName(e.emirate)}</p>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </main>
  );
}
