import Link from 'next/link';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import { EMIRATES } from '@/lib/constants';
import { emirateName } from '@/lib/community';
import { formatWhen } from '@/lib/format-date';

export default async function JobsPage({ searchParams }: { searchParams: Promise<{ emirate?: string }> }) {
  const { emirate } = await searchParams;
  const locale = await getRequestLocale();
  const viewerId = await getViewerId();
  const validEmirate = EMIRATES.some(e => e.slug === emirate) ? emirate : undefined;
  const jobs = await prisma.job.findMany({
    where: { status: 'OPEN', ...(validEmirate ? { emirate: validEmirate } : {}) },
    select: {
      id: true, title: true, company: true, emirate: true, area: true, createdAt: true,
      poster: { select: { personalProfile: { select: { verified: true } } } },
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  return (
    <main className="container-content py-8 space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-2xl font-semibold">{t(locale, 'jobs.title')}</h1>
        {viewerId && <Link href="/jobs/new" className="btn-primary px-4 py-2 text-sm">{t(locale, 'jobs.post')}</Link>}
      </header>

      <nav aria-label="Emirate filter" className="flex flex-wrap gap-2 text-sm">
        <Link href="/jobs" className={!validEmirate ? 'font-semibold text-primary' : 'text-text-secondary'}>{t(locale, 'jobs.allEmirates')}</Link>
        {EMIRATES.map(e => (
          <Link key={e.slug} href={`/jobs?emirate=${e.slug}`} className={validEmirate === e.slug ? 'font-semibold text-primary' : 'text-text-secondary'}>{e.name}</Link>
        ))}
      </nav>

      {jobs.length === 0 && <p className="text-text-secondary">{t(locale, 'jobs.noJobs')}</p>}
      <ul className="space-y-3">
        {jobs.map(j => (
          <li key={j.id} className="card space-y-1">
            <Link href={`/jobs/${j.id}`} className="font-medium text-primary">{j.title}</Link>
            <p className="text-sm text-text-secondary">
              {j.company} · {emirateName(j.emirate)}{j.area ? ` · ${j.area}` : ''} · {formatWhen(j.createdAt, locale)}
            </p>
            {!j.poster.personalProfile?.verified && (
              <p className="text-xs text-red-700">{t(locale, 'jobs.unverifiedPoster')}</p>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
