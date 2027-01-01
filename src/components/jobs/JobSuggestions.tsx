import Link from 'next/link';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { t, type Locale } from '@/lib/i18n';
import { openJobWhere } from '@/lib/jobs';
import { Card } from '@/components/ui';

// Open jobs in the member's emirate or with a title that matches one of their skills. Plain database query, no AI.
export default async function JobSuggestions({ locale }: { locale: Locale }) {
  const viewerId = await getViewerId();
  if (!viewerId) return null;
  const profile = await prisma.personalProfile.findUnique({
    where: { userId: viewerId },
    select: { emirate: true, skills: { select: { name: true } } },
  });
  if (!profile) return null;
  const skills = profile.skills.map(s => s.name).slice(0, 10);
  const or = [
    ...(profile.emirate ? [{ emirate: profile.emirate }] : []),
    ...skills.map(name => ({ title: { contains: name, mode: 'insensitive' as const } })),
  ];
  if (or.length === 0) return null;
  const jobs = await prisma.job.findMany({
    where: { ...openJobWhere(), posterId: { not: viewerId }, OR: or },
    orderBy: { createdAt: 'desc' },
    take: 5,
    select: { id: true, title: true, company: true },
  });
  if (jobs.length === 0) return null;
  return (
    <section aria-labelledby="job-suggest" className="space-y-3">
      <h2 id="job-suggest" className="text-lg font-semibold text-deep">{t(locale, 'jobs.suggested')}</h2>
      <ul className="grid gap-3 md:grid-cols-2">
        {jobs.map(j => (
          <li key={j.id}>
            <Card>
              <Link href={`/jobs/${j.id}`} className="font-semibold text-primary">{j.title}</Link>
              <p className="text-sm text-text-secondary">{j.company}</p>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}
