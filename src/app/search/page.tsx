import { pageMeta } from '@/lib/seo';
import Link from 'next/link';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import { profilePath } from '@/lib/profile-path';
import { cleanParams, searchOthers, searchPeople } from '@/lib/search';
import { EMIRATES } from '@/lib/constants';
import { PageHeader, Card, EmptyState } from '@/components/ui';
import { inputClass } from '@/components/profile/ProfileFields';
import { slugify } from '@/lib/network';

export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // Result pages are not indexed; only the search page itself is.
  const filtered = Object.keys(await searchParams).length > 0;
  return pageMeta('Find Malayalee professionals in the UAE', 'Search members, groups, events and jobs by emirate, skill, college or industry.', '/search', !filtered);
}

// Search across people, groups, events, jobs and companies. Filters combine with the query.
export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const locale = await getRequestLocale();
  const p = cleanParams(await searchParams);
  const [people, others] = p.q || p.district || p.skill || p.college || p.industry || p.emirate
    ? await Promise.all([searchPeople(p), searchOthers(p)])
    : [[], { groups: [], events: [], jobs: [], companies: [] }];
  const searched = !!(p.q || p.district || p.skill || p.college || p.industry || p.emirate);

  return (
    <main className="container-content space-y-6 py-8">
      <PageHeader title={t(locale, 'search.title')} lead={t(locale, 'search.lead')} />
      <form method="get" className="card grid gap-3 md:grid-cols-2">
        <label htmlFor="s-q" className="block text-sm font-medium md:col-span-2">{t(locale, 'search.query')}
          <input id="s-q" name="q" defaultValue={p.q ?? ''} maxLength={80} className={inputClass} />
        </label>
        <label htmlFor="s-emirate" className="block text-sm font-medium">{t(locale, 'community.emirate')}
          <select id="s-emirate" name="emirate" defaultValue={p.emirate ?? ''} className={inputClass}>
            <option value="">—</option>
            {EMIRATES.map(e => <option key={e.slug} value={e.slug}>{e.name}</option>)}
          </select>
        </label>
        <label htmlFor="s-district" className="block text-sm font-medium">{t(locale, 'search.district')}
          <input id="s-district" name="district" defaultValue={p.district ?? ''} className={inputClass} />
        </label>
        <label htmlFor="s-skill" className="block text-sm font-medium">{t(locale, 'search.skill')}
          <input id="s-skill" name="skill" defaultValue={p.skill ?? ''} className={inputClass} />
        </label>
        <label htmlFor="s-college" className="block text-sm font-medium">{t(locale, 'search.college')}
          <input id="s-college" name="college" defaultValue={p.college ?? ''} className={inputClass} />
        </label>
        <label htmlFor="s-industry" className="block text-sm font-medium">{t(locale, 'search.industry')}
          <input id="s-industry" name="industry" defaultValue={p.industry ?? ''} className={inputClass} />
        </label>
        <button type="submit" className="btn-primary px-5 py-2.5 text-sm md:col-span-2 md:w-fit">{t(locale, 'search.go')}</button>
      </form>

      {!searched && <p className="text-sm text-text-secondary">{t(locale, 'search.hint')}</p>}
      {searched && (
        <div className="grid gap-8">
          <section aria-labelledby="sr-people" className="space-y-3">
            <h2 id="sr-people" className="text-lg font-semibold text-deep">{t(locale, 'search.people')}</h2>
            {people.length === 0 ? <EmptyState title={t(locale, 'search.noPeople')} text="" /> : (
              <ul className="grid gap-3 md:grid-cols-2">
                {people.map(m => <li key={m.userId}><Card><Link href={profilePath(m.username)} className="font-semibold text-primary">{m.name}</Link>{m.headline && <p className="text-sm text-text-secondary">{m.headline}</p>}</Card></li>)}
              </ul>
            )}
          </section>
          <section aria-labelledby="sr-groups" className="space-y-3">
            <h2 id="sr-groups" className="text-lg font-semibold text-deep">{t(locale, 'search.groups')}</h2>
            <ul className="flex flex-wrap gap-2 text-sm">{others.groups.map(g => <li key={g.slug}><Link href={`/groups/${g.slug}`} className="badge">{g.name}</Link></li>)}</ul>
          </section>
          <section aria-labelledby="sr-events" className="space-y-3">
            <h2 id="sr-events" className="text-lg font-semibold text-deep">{t(locale, 'search.events')}</h2>
            <ul className="flex flex-wrap gap-2 text-sm">{others.events.map(e => <li key={e.id}><Link href={`/events#${e.id}`} className="badge">{e.title}</Link></li>)}</ul>
          </section>
          <section aria-labelledby="sr-jobs" className="space-y-3">
            <h2 id="sr-jobs" className="text-lg font-semibold text-deep">{t(locale, 'search.jobs')}</h2>
            <ul className="flex flex-wrap gap-2 text-sm">{others.jobs.map(j => <li key={j.id}><Link href={`/jobs/${j.id}`} className="badge">{j.title}</Link></li>)}</ul>
          </section>
          <section aria-labelledby="sr-companies" className="space-y-3">
            <h2 id="sr-companies" className="text-lg font-semibold text-deep">{t(locale, 'search.companies')}</h2>
            <ul className="flex flex-wrap gap-2 text-sm">{others.companies.map(c => <li key={c}><Link href={`/hubs/company/${slugify(c)}`} className="badge">{c}</Link></li>)}</ul>
          </section>
        </div>
      )}
    </main>
  );
}
