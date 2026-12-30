import Link from 'next/link';
import { prisma } from '@/lib/db';
import { t, type Locale } from '@/lib/i18n';
import { profilePath } from '@/lib/profile-path';
import { EndorseSkill, RecommendForm } from '@/components/trust/TrustClient';

// Skills with endorsement counts, and recommendations the member has chosen to show.
export default async function ProfileTrust({ locale, profileId, userId, viewerId }: { locale: Locale; profileId: string; userId: string; viewerId: string | null }) {
  const isSelf = viewerId === userId;
  const [skills, mine, recs] = await Promise.all([
    prisma.skill.findMany({
      where: { profileId },
      select: { id: true, name: true, _count: { select: { endorsements: true } }, endorsements: { where: { fromUserId: viewerId ?? '' }, select: { id: true } } },
      orderBy: { name: 'asc' },
    }),
    Promise.resolve(null),
    prisma.recommendation.findMany({
      where: { toUserId: userId, status: 'SHOWN' },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: { id: true, body: true, fromUser: { select: { personalProfile: { select: { name: true, username: true } } } } },
    }),
  ]);
  void mine;

  return (
    <div className="space-y-6">
      <section aria-labelledby="pt-skills" className="card space-y-3">
        <h2 id="pt-skills" className="text-lg font-semibold">{t(locale, 'endorse.title')}</h2>
        {skills.length === 0 ? (
          <p className="text-sm text-text-secondary">{t(locale, 'endorse.none')}</p>
        ) : (
          <ul className="flex flex-wrap gap-3">
            {skills.map(s => (
              <li key={s.id}>
                {viewerId && !isSelf
                  ? <EndorseSkill locale={locale} skillId={s.id} name={s.name} count={s._count.endorsements} endorsed={s.endorsements.length > 0} />
                  : <span className="badge">{s.name} · {s._count.endorsements}</span>}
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
              {r.fromUser.personalProfile && (
                <Link href={profilePath(r.fromUser.personalProfile.username)} className="text-xs text-primary underline">{r.fromUser.personalProfile.name}</Link>
              )}
            </li>
          ))}
        </ul>
        {viewerId && !isSelf && (
          <div className="border-t border-border pt-3">
            <RecommendForm locale={locale} toUserId={userId} />
          </div>
        )}
      </section>
    </div>
  );
}
