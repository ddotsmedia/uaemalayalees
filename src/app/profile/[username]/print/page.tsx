import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import { relationshipFor } from '@/lib/relationship';
import { canView } from '@/lib/visibility';
import { usernameFromParam } from '@/lib/profile-path';
import { t } from '@/lib/i18n';
import { emirateName } from '@/lib/community';
import { PrintButton } from '@/components/trust/TrustClient';

export const metadata: Metadata = { robots: { index: false, follow: false } };

// A print-friendly profile (File > Print > Save as PDF). Shows only what the member's CV setting allows.
export default async function PrintProfile({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const locale = await getRequestLocale();
  const profile = await prisma.personalProfile.findUnique({
    where: { username: usernameFromParam(username) },
    select: {
      name: true, headline: true, bio: true, emirate: true, area: true, languages: true, cvVisibility: true,
      userId: true,
      experiences: { orderBy: { startYear: 'desc' }, select: { title: true, company: true, startYear: true, endYear: true, current: true } },
      educations: { orderBy: { startYear: 'desc' }, select: { school: true, degree: true, startYear: true, endYear: true } },
      skills: { orderBy: { name: 'asc' }, select: { name: true } },
    },
  });
  if (!profile) notFound();
  const relationship = await relationshipFor(await getViewerId(), profile.userId);
  if (!canView(profile.cvVisibility, relationship)) notFound();

  return (
    <main className="container-content max-w-3xl space-y-6 py-8 print:max-w-none print:p-0">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <p className="text-sm text-text-secondary">{t(locale, 'print.note')}</p>
        <PrintButton locale={locale} />
      </div>
      <header className="space-y-1 border-b border-border pb-4">
        <h1 className="text-2xl font-bold text-deep">{profile.name}</h1>
        {profile.headline && <p className="text-text-secondary">{profile.headline}</p>}
        <p className="text-sm text-text-secondary">{profile.emirate ? (emirateName(profile.emirate) ?? '') : ''}{profile.area ? ` · ${profile.area}` : ''}</p>
      </header>
      {profile.bio && <section><h2 className="font-semibold">{t(locale, 'print.about')}</h2><p className="whitespace-pre-line">{profile.bio}</p></section>}
      {profile.experiences.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">{t(locale, 'print.experience')}</h2>
          <ul className="space-y-2">
            {profile.experiences.map((e, i) => (
              <li key={i}><p className="font-medium">{e.title} · {e.company}</p><p className="text-sm text-text-secondary">{e.startYear} – {e.current ? t(locale, 'print.present') : e.endYear ?? ''}</p></li>
            ))}
          </ul>
        </section>
      )}
      {profile.educations.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">{t(locale, 'print.education')}</h2>
          <ul className="space-y-2">
            {profile.educations.map((e, i) => (
              <li key={i}><p className="font-medium">{e.degree} · {e.school}</p><p className="text-sm text-text-secondary">{e.startYear} – {e.endYear ?? ''}</p></li>
            ))}
          </ul>
        </section>
      )}
      {profile.skills.length > 0 && <section><h2 className="font-semibold">{t(locale, 'print.skills')}</h2><p>{profile.skills.map(s => s.name).join(', ')}</p></section>}
      {profile.languages.length > 0 && <section><h2 className="font-semibold">{t(locale, 'print.languages')}</h2><p>{profile.languages.join(', ')}</p></section>}
    </main>
  );
}
