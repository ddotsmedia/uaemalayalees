import { notFound } from 'next/navigation';
import GroupPosts from '@/components/groups/GroupPosts';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import { emirateName } from '@/lib/community';
import GroupMembership from '@/components/community/GroupMembership';
import ManageGroup from '@/components/community/ManageGroup';
import ReportButton from '@/components/safety/ReportButton';
import { canManageGroup } from '@/lib/community-access';

export default async function GroupPage({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = await params;
  const group = await prisma.group.findUnique({
    where: { id: groupId },
    select: { id: true, name: true, description: true, emirate: true, _count: { select: { memberships: true } } },
  });
  if (!group) notFound();

  const locale = await getRequestLocale();
  const viewerId = await getViewerId();
  const canManage = viewerId ? await canManageGroup(viewerId, groupId) : false;
  const membership = viewerId
    ? await prisma.membership.findUnique({ where: { groupId_userId: { groupId, userId: viewerId } }, select: { role: true, status: true } })
    : null;

  return (
    <main className="container-content py-8 max-w-2xl space-y-6">
      <header className="space-y-1">
        <h1 className="text-3xl font-bold text-primary">{group.name}</h1>
        <p className="text-sm text-text-secondary">
          {emirateName(group.emirate)} · {group._count.memberships} {t(locale, 'community.members')}
          {membership?.role === 'ADMIN' && ` · ${t(locale, 'community.groupAdmin')}`}
        </p>
      </header>
      {group.description && <p className="whitespace-pre-line">{group.description}</p>}
      <GroupMembership locale={locale} groupId={group.id} signedIn={!!viewerId} initialJoined={membership?.status === 'ACTIVE'} />
      {viewerId && <ReportButton locale={locale} targetType="group" targetId={group.id} signedIn />}
      {canManage && <ManageGroup locale={locale} groupId={group.id} name={group.name} description={group.description} />}
      <GroupPosts groupId={group.id} isMember={membership?.status === 'ACTIVE'} canManage={canManage} />
    </main>
  );
}
