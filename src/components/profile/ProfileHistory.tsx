import { prisma } from '@/lib/db';
import { t, type Locale } from '@/lib/i18n';

const years = (a: number | null, b: number | null, current = false) => [a, current ? '…' : b].filter(Boolean).join(' – ');

// Work, education, languages and links on the public profile page.
export default async function ProfileHistory({ locale, profileId }: { locale: Locale; profileId: string }) {
  const p = await prisma.personalProfile.findUnique({
    where: { id: profileId },
    select: {
      languages: true, openToWork: true, links: true,
      experiences: { orderBy: [{ current: 'desc' }, { startYear: 'desc' }] },
      educations: { orderBy: { startYear: 'desc' } },
    },
  });
  if (!p) return null;
  const links = Object.entries((p.links ?? {}) as Record<string, unknown>).filter((e): e is [string, string] => typeof e[1] === 'string' && /^https?:\/\//i.test(e[1]));
  if (!p.experiences.length && !p.educations.length && !p.languages.length && !links.length && !p.openToWork) return null;
  return (
    <div className="card space-y-4">
      {p.openToWork && <p><span className="badge">{t(locale, 'onboarding.openToWork')}</span></p>}
      {p.experiences.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">{t(locale, 'editor.workSection')}</h2>
          {p.experiences.map(e => <div key={e.id}><p className="font-medium">{e.title}</p><p className="text-sm text-text-secondary">{[e.company, years(e.startYear, e.endYear, e.current)].filter(Boolean).join(' · ')}</p></div>)}
        </section>
      )}
      {p.educations.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">{t(locale, 'editor.educationSection')}</h2>
          {p.educations.map(e => <div key={e.id}><p className="font-medium">{e.school}</p><p className="text-sm text-text-secondary">{[e.degree, years(e.startYear, e.endYear)].filter(Boolean).join(' · ')}</p></div>)}
        </section>
      )}
      {p.languages.length > 0 && <p className="text-sm">{t(locale, 'onboarding.languages')}: {p.languages.join(', ')}</p>}
      {links.length > 0 && <p className="flex gap-4 text-sm">{links.map(([k, url]) => <a key={k} href={url} target="_blank" rel="noopener noreferrer nofollow" className="capitalize text-primary underline">{k}</a>)}</p>}
    </div>
  );
}
