import { notFound, redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import { slugify } from '@/lib/network';
import HubList from '@/components/network/HubList';

// Members from a Kerala district. Members only; people who set home district to "only me" are left out.
export default async function DistrictHub({ params }: { params: Promise<{ slug: string }> }) {
  const viewerId = await getViewerId();
  if (!viewerId) redirect('/auth/signin');
  const { slug } = await params;
  const locale = await getRequestLocale();
  const names = await prisma.personalProfile.findMany({ where: { nativePlace: { not: null } }, distinct: ['nativePlace'], select: { nativePlace: true }, take: 500 });
  const district = names.map(n => n.nativePlace!).find(n => slugify(n) === slug);
  if (!district) notFound();
  const members = await prisma.personalProfile.findMany({
    where: { active: true, listed: true, approvalStatus: 'APPROVED', nativePlace: district, homeDistrictVisibility: { not: 'ONLY_ME' } },
    orderBy: { name: 'asc' }, take: 200,
    select: { name: true, username: true, headline: true, emirate: true },
  });
  return <HubList locale={locale} title={district} lead={t(locale, 'hub.districtLead')} members={members} />;
}
