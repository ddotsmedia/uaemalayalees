import Link from 'next/link';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import { t } from '@/lib/i18n';
import { Card, EmptyState, PageHeader } from '@/components/ui';
import { otherParticipant } from '@/lib/messages';

export default async function MessagesPage() {
  const viewerId = await getViewerId();
  if (!viewerId) redirect('/auth/signin');
  const locale = await getRequestLocale();
  const convs = await prisma.conversation.findMany({
    where: { OR: [{ userAId: viewerId }, { userBId: viewerId }] },
    orderBy: { lastMessageAt: 'desc' },
    take: 50,
    select: {
      id: true, userAId: true, userBId: true,
      userA: { select: { personalProfile: { select: { name: true } } } },
      userB: { select: { personalProfile: { select: { name: true } } } },
      messages: { orderBy: { createdAt: 'desc' }, take: 1, select: { body: true, senderId: true } },
    },
  });
  const unread = convs.length === 0 ? [] : await prisma.message.groupBy({
    by: ['conversationId'],
    where: { readAt: null, senderId: { not: viewerId }, conversationId: { in: convs.map(c => c.id) } },
    _count: { _all: true },
  });
  const unreadBy = new Map(unread.map(u => [u.conversationId, u._count._all]));

  return (
    <main className="container-content space-y-6 py-8">
      <PageHeader title={t(locale, 'messages.title')} lead={t(locale, 'messages.lead')} />
      {convs.length === 0 ? (
        <EmptyState title={t(locale, 'messages.empty')} text="" />
      ) : (
        <ul className="space-y-3">
          {convs.map(c => {
            const other = otherParticipant(c, viewerId) === c.userAId ? c.userA : c.userB;
            const last = c.messages[0];
            const count = unreadBy.get(c.id) ?? 0;
            return (
              <li key={c.id}>
                <Card>
                  <div className="flex items-center justify-between gap-2">
                    <Link href={`/messages/${c.id}`} className="font-semibold text-primary">{other.personalProfile?.name ?? '—'}</Link>
                    {count > 0 && <span className="rounded-full bg-accent px-2 text-xs font-semibold text-accent-text">{count}</span>}
                  </div>
                  {last && <p className="mt-1 truncate text-sm text-text-secondary">{last.senderId === viewerId ? `${t(locale, 'messages.you')}: ` : ''}{last.body}</p>}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
