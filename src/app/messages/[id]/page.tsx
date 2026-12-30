import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { getRequestLocale } from '@/lib/locale-server';
import { isBlockedEitherWay } from '@/lib/blocks';
import { isParticipant, otherParticipant, THREAD_LIMIT } from '@/lib/messages';
import { t, tf } from '@/lib/i18n';
import ThreadClient from '@/components/messages/ThreadClient';

// Only the two people in the conversation can open it. Anyone else gets a not-found page.
export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const viewerId = await getViewerId();
  if (!viewerId) redirect('/auth/signin');
  const locale = await getRequestLocale();
  const { id } = await params;
  const conv = await prisma.conversation.findUnique({
    where: { id },
    select: {
      id: true, userAId: true, userBId: true,
      messages: { orderBy: { createdAt: 'asc' }, take: THREAD_LIMIT, select: { id: true, senderId: true, body: true, createdAt: true } },
    },
  });
  if (!conv || !isParticipant(conv, viewerId)) notFound();

  const otherId = otherParticipant(conv, viewerId);
  const [other, blocked] = await Promise.all([
    prisma.user.findUnique({ where: { id: otherId }, select: { personalProfile: { select: { name: true, username: true } } } }),
    isBlockedEitherWay(viewerId, otherId),
  ]);
  const name = other?.personalProfile?.name ?? '—';
  await prisma.message.updateMany({ where: { conversationId: id, senderId: otherId, readAt: null }, data: { readAt: new Date() } });

  return (
    <main className="container-content max-w-2xl space-y-4 py-8">
      <Link href="/messages" className="text-sm text-primary underline">{t(locale, 'messages.back')}</Link>
      <h1 className="text-xl font-bold text-deep">{tf(locale, 'messages.withMember', { name })}</h1>
      <ThreadClient
        locale={locale}
        id={id}
        canSend={!blocked}
        initial={conv.messages.map(m => ({ id: m.id, mine: m.senderId === viewerId, body: m.body, createdAt: m.createdAt.toISOString() }))}
      />
    </main>
  );
}
