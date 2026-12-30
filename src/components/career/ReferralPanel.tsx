import { prisma } from '@/lib/db';
import { connectionIds } from '@/lib/network';
import { t, type Locale } from '@/lib/i18n';
import { ReferralForm } from '@/components/career/CareerClient';

// On a job: my connections who list work at this company, and a way to ask for a referral.
export default async function ReferralPanel({ locale, jobId, company, viewerId }: { locale: Locale; jobId: string; company: string; viewerId: string }) {
  const ids = await connectionIds(viewerId);
  if (ids.length === 0) return null;
  const people = await prisma.personalProfile.findMany({
    where: { userId: { in: ids }, experiences: { some: { company: { equals: company, mode: 'insensitive' } } } },
    take: 20,
    select: { userId: true, name: true },
  });
  if (people.length === 0) return null;
  return (
    <section aria-labelledby="ref-panel" className="card space-y-3">
      <h2 id="ref-panel" className="font-semibold">{t(locale, 'career.referralTitle')}</h2>
      <ul className="space-y-3">
        {people.map(p => (
          <li key={p.userId} className="space-y-2">
            <p className="text-sm font-medium">{p.name}</p>
            <ReferralForm locale={locale} jobId={jobId} toUserId={p.userId} />
          </li>
        ))}
      </ul>
    </section>
  );
}
