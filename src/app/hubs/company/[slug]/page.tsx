import { notFound, redirect } from 'next/navigation';
import CompanyActions from '@/components/company/CompanyActions';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import { slugify } from '@/lib/network';
import HubList from '@/components/network/HubList';

// Company page: members who list this employer. Members only.
export default async function CompanyHub({ params }: { params: Promise<{ slug: string }> }) {
  const viewerId = await getViewerId();
  if (!viewerId) redirect('/auth/signin');
  const { slug } = await params;
  const locale = await getRequestLocale();
  const companies = await prisma.experience.findMany({ distinct: ['company'], select: { company: true }, take: 500 });
  const company = companies.map(c => c.company).find(n => slugify(n) === slug);
  if (!company) notFound();
  const members = await prisma.personalProfile.findMany({
    where: { active: true, listed: true, approvalStatus: 'APPROVED', experiences: { some: { company } } },
    orderBy: { name: 'asc' }, take: 200,
    select: { name: true, username: true, headline: true, emirate: true },
  });
  return (
    <>
      <div className="container-content pt-8"><CompanyActions slug={slug} /></div>
      <HubList locale={locale} title={company} lead={t(locale, 'hub.companyLead')} members={members} />
    </>
  );
}
