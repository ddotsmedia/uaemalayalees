import { notFound, redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import { slugify } from '@/lib/network';
import HubList from '@/components/network/HubList';

// Members who studied at a college or school. Members only.
export default async function CollegeHub({ params }: { params: Promise<{ slug: string }> }) {
  const viewerId = await getViewerId();
  if (!viewerId) redirect('/auth/signin');
  const { slug } = await params;
  const locale = await getRequestLocale();
  const schools = await prisma.education.findMany({ distinct: ['school'], select: { school: true }, take: 500 });
  const school = schools.map(s => s.school).find(n => slugify(n) === slug);
  if (!school) notFound();
  const members = await prisma.personalProfile.findMany({
    where: { active: true, listed: true, approvalStatus: 'APPROVED', educations: { some: { school } } },
    orderBy: { name: 'asc' }, take: 200,
    select: { name: true, username: true, headline: true, emirate: true },
  });
  return <HubList locale={locale} title={school} lead={t(locale, 'hub.collegeLead')} members={members} />;
}
