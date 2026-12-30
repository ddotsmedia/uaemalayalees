import { redirect } from 'next/navigation';
import Link from 'next/link';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import { Card, PageHeader } from '@/components/ui';
import { profilePath } from '@/lib/profile-path';
import { MentorProfileForm, MentorRequestForm } from '@/components/career/CareerClient';

// Mentors by topic. Members only. Anyone can offer to mentor; capacity limits how many requests are accepted.
export default async function MentorsPage({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  const viewerId = await getViewerId();
  if (!viewerId) redirect('/auth/signin');
  const locale = await getRequestLocale();
  const { topic: rawTopic } = await searchParams;
  const topic = rawTopic?.trim().toLowerCase().slice(0, 30) || null;
  const [mentors, mine, incoming] = await Promise.all([
    prisma.mentorProfile.findMany({
      where: { active: true, ...(topic ? { topics: { has: topic } } : {}), userId: { not: viewerId } },
      take: 50,
      select: { userId: true, topics: true, capacity: true, user: { select: { personalProfile: { select: { name: true, username: true, headline: true } } } } },
    }),
    prisma.mentorProfile.findUnique({ where: { userId: viewerId }, select: { topics: true, capacity: true, active: true } }),
    prisma.mentorRequest.findMany({ where: { mentorId: viewerId, status: 'PENDING' }, take: 50, select: { id: true, note: true, mentee: { select: { personalProfile: { select: { name: true } } } } } }),
  ]);
  return (
    <main className="container-content space-y-8 py-8">
      <PageHeader title={t(locale, 'career.mentorsTitle')} lead={t(locale, 'career.mentorsLead')} />
      {topic && <p className="text-sm">{t(locale, 'career.filtering')} <span className="badge">{topic}</span> · <Link href="/mentors" className="text-primary underline">{t(locale, 'career.clear')}</Link></p>}
      <section aria-labelledby="mentor-list" className="space-y-3">
        <h2 id="mentor-list" className="sr-only">{t(locale, 'career.mentorsTitle')}</h2>
        {mentors.length === 0 && <p className="text-sm text-text-secondary">{t(locale, 'career.noMentors')}</p>}
        <ul className="grid gap-3 md:grid-cols-2">
          {mentors.map(m => m.user.personalProfile && (
            <li key={m.userId}><Card className="space-y-2">
              <Link href={profilePath(m.user.personalProfile.username)} className="font-semibold text-primary">{m.user.personalProfile.name}</Link>
              {m.user.personalProfile.headline && <p className="text-sm text-text-secondary">{m.user.personalProfile.headline}</p>}
              <div className="flex flex-wrap gap-2 text-xs">{m.topics.map(tp => <Link key={tp} href={`/mentors?topic=${encodeURIComponent(tp)}`} className="badge">{tp}</Link>)}</div>
              <MentorRequestForm locale={locale} mentorId={m.userId} />
            </Card></li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="mentor-mine" className="card space-y-3">
        <h2 id="mentor-mine" className="font-semibold">{t(locale, 'career.becomeMentor')}</h2>
        <MentorProfileForm locale={locale} topics={mine?.topics ?? []} capacity={mine?.capacity ?? 2} active={mine?.active ?? false} />
        {incoming.length > 0 && <ul className="space-y-2 border-t border-border pt-3 text-sm">{incoming.map(r => <li key={r.id}>{r.mentee.personalProfile?.name ?? '—'}: {r.note}</li>)}</ul>}
      </section>
    </main>
  );
}
