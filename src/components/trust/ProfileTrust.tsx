import Link from 'next/link';
import { prisma } from '@/lib/db';
import { t, type Locale } from '@/lib/i18n';
import { profilePath } from '@/lib/profile-path';
import { EndorseSkill, RecommendForm } from '@/components/trust/TrustClient';

// Skills with endorsement counts, and approved recommendations. Only the person recommended can approve one.
export default async function ProfileTrust({ locale, profileId, userId, viewerId }: { locale: Locale; profileId: string; userId: string; viewerId: string | null }) {
  const isSelf = viewerId === userId;
  const [skills, counts, mine, recs] = await Promise.all([
    prisma.skill.findMany({ where: { profileId }, select: { name: true }, orderBy: { name: 'asc' } }),
    prisma.endorsement.groupBy({ by: ['skill'], where: { profileUserId: userId }, _count: { _all: true } }),
    viewerId ? prisma.endorsement.findMany({ where: { endorserId: viewerId, profileUserId: userId }, select: { skill: true } }) : Promise.resolve([]),
    prisma.recommendation.findMany({
      where: { recipientId: userId, status: 'APPROVED' },
      orderBy: { decidedAt: 'desc' },
      take: 10,
      select: { id: true, body: true, author: { select: { personalProfile: { select: { name: true, username: true } } } } },
    }),
  ]);
  const countBy = new Map(counts.map(c => [c.skill, c._count._all]));
  const endorsedSet = new Set(mine.map(m => m.skill));

  return (
    <div className="space-y-6">
      <section aria-labelledby="pt-skills" className="card space-y-3">
        <h2 id="pt-skills" className="text-lg font-semibold">{t(locale, 'endorse.title')}</h2>
        {skills.length === 0 ? (
          <p className="text-sm text-text-secondary">{t(locale, 'endorse.none')}</p>
        ) : (
          <ul className="flex flex-wrap gap-3">
            {skills.map(s => (
              <li key={s.name}>
                {viewerId && !isSelf
                  ? <EndorseSkill locale={locale} profileUserId={userId} skill={s.name} count={countBy.get(s.name) ?? 0} endorsed={endorsedSet.has(s.name)} />
                  : <span className="badge">{s.name} · {countBy.get(s.name) ?? 0}</span>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="pt-recs" className="card space-y-3">
        <h2 id="pt-recs" className="text-lg font-semibold">{t(locale, 'recommend.title')}</h2>
        {recs.length === 0 && <p className="text-sm text-text-secondary">{t(locale, 'recommend.none')}</p>}
        <ul className="space-y-3">
          {recs.map(r => (
            <li key={r.id} className="border-l-4 border-accent pl-3">
              <p className="whitespace-pre-line text-sm">{r.body}</p>
              {r.author.personalProfile && (
                <Link href={profilePath(r.author.personalProfile.username)} className="text-xs text-primary underline">{r.author.personalProfile.name}</Link>
              )}
            </li>
          ))}
        </ul>
        {viewerId && !isSelf && (
          <div className="border-t border-border pt-3">
            <RecommendForm locale={locale} recipientUserId={userId} />
          </div>
        )}
      </section>
    </div>
  );
}
