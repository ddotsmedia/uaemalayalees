import { pageMeta } from '@/lib/seo';
import Link from 'next/link';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import { t, tf } from '@/lib/i18n';
import { EMIRATES } from '@/lib/constants';
import { JOB_EXPERIENCE, JOB_TYPES, openJobWhere } from '@/lib/jobs';
import JobSuggestions from '@/components/jobs/JobSuggestions';
import JobCard, { jobCardSelect } from '@/components/jobs/JobCard';
import { inputClass } from '@/components/profile/ProfileFields';

export const metadata = pageMeta('Jobs in the UAE for Malayalees', 'Open jobs in Dubai, Abu Dhabi, Sharjah and the other emirates, shared on the UAE Malayalees network.', '/jobs');

type Search = { q?: string; emirate?: string; type?: string; exp?: string; days?: string; view?: string };

export default async function JobsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const raw = await searchParams;
  const locale = await getRequestLocale();
  const viewerId = await getViewerId();
  const q = typeof raw.q === 'string' ? raw.q.trim().slice(0, 80) : '';
  const emirate = EMIRATES.some(e => e.slug === raw.emirate) ? raw.emirate : undefined;
  const type = JOB_TYPES.find(x => x === raw.type);
  const exp = JOB_EXPERIENCE.find(x => x === raw.exp);
  const days = ['1', '7', '30'].find(x => x === raw.days);
  const view = viewerId && (raw.view === 'saved' || raw.view === 'applied') ? raw.view : 'all';

  const [applications, savedRows] = viewerId
    ? await Promise.all([
        prisma.application.findMany({ where: { applicantId: viewerId }, select: { jobId: true, status: true } }),
        prisma.savedJob.findMany({ where: { userId: viewerId }, select: { jobId: true } }),
      ])
    : [[], []];
  const saved = new Set(savedRows.map(r => r.jobId));
  const applied = new Map(applications.map(a => [a.jobId, a.status]));
  const text = { contains: q, mode: 'insensitive' as const };

  const base = view === 'saved' ? { id: { in: [...saved] }, status: { not: 'DRAFT' as const } }
    : view === 'applied' ? { id: { in: [...applied.keys()] } }
    : openJobWhere();
  const jobs = await prisma.job.findMany({
    where: {
      ...base,
      ...(emirate ? { emirate } : {}),
      ...(type ? { jobType: type } : {}),
      ...(exp ? { experience: exp } : {}),
      ...(days ? { createdAt: { gte: new Date(Date.now() - Number(days) * 86400000) } } : {}),
      ...(q ? { OR: [{ title: text }, { company: text }, { description: text }, { area: text }] } : {}),
    },
    select: jobCardSelect,
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  const choose = (name: string, label: string, value: string | undefined, options: Array<[string, string]>) => (
    <label className="block text-sm font-medium">{label}
      <select name={name} defaultValue={value ?? ''} className={inputClass}>
        <option value="">{t(locale, 'people.any')}</option>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
  const tab = (v: string, label: string) => (
    <Link href={v === 'all' ? '/jobs' : `/jobs?view=${v}`} aria-current={view === v ? 'page' : undefined} className={`px-3 py-2 ${view === v ? 'border-b-2 border-primary font-semibold text-primary' : 'text-text-secondary'}`}>{label}</Link>
  );

  return (
    <main className="container-content py-8 space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-2xl font-semibold">{t(locale, 'jobs.title')}</h1>
        {viewerId && <Link href="/jobs/new" className="btn-primary px-4 py-2 text-sm">{t(locale, 'jobs.post')}</Link>}
      </header>
      {viewerId && <nav aria-label={t(locale, 'jobs.title')} className="flex gap-2 border-b border-border text-sm">{tab('all', t(locale, 'jobx.all'))}{tab('saved', t(locale, 'jobx.savedTab'))}{tab('applied', t(locale, 'jobx.appliedTab'))}</nav>}

      <form method="get" className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {view !== 'all' && <input type="hidden" name="view" value={view} />}
        <label className="block text-sm font-medium sm:col-span-2 lg:col-span-5">{t(locale, 'jobx.search')}
          <input name="q" defaultValue={q} maxLength={80} className={inputClass} />
        </label>
        {choose('emirate', t(locale, 'community.emirate'), emirate, EMIRATES.map(e => [e.slug, e.name]))}
        {choose('type', t(locale, 'jobx.type'), type, JOB_TYPES.map(x => [x, t(locale, `jobx.type_${x}`)]))}
        {choose('exp', t(locale, 'people.experience'), exp, JOB_EXPERIENCE.map(x => [x, t(locale, `people.exp_${x}`)]))}
        {choose('days', t(locale, 'jobx.posted'), days, [['1', t(locale, 'jobx.day1')], ['7', t(locale, 'jobx.day7')], ['30', t(locale, 'jobx.day30')]])}
        <button type="submit" className="btn-primary min-h-[44px] self-end px-4 text-sm">{t(locale, 'network.applyFilters')}</button>
      </form>

      {view === 'all' && !q && !emirate && !type && !exp && !days && <JobSuggestions locale={locale} />}
      <p className="text-text-secondary">{tf(locale, 'jobx.count', { count: jobs.length })}</p>
      {jobs.length === 0 && <p className="text-text-secondary">{t(locale, 'jobs.noJobs')}</p>}
      <ul className="grid gap-3 md:grid-cols-2">
        {jobs.map(j => {
          const status = applied.get(j.id);
          return <li key={j.id}><JobCard locale={locale} job={j} saved={saved.has(j.id)} signedIn={!!viewerId} note={status ? t(locale, `jobx.app_${status}`) : undefined} /></li>;
        })}
      </ul>
    </main>
  );
}
