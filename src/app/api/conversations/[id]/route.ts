import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { isBlockedEitherWay } from '@/lib/blocks';
import { THREAD_LIMIT, isParticipant, otherParticipant } from '@/lib/messages';
import { logServerError } from '@/lib/error-log';

// Only the two people in a conversation can read it. Opening it marks the other person's messages as read.
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const { id } = await params;
    const conv = await prisma.conversation.findUnique({
      where: { id },
      select: {
        id: true, userAId: true, userBId: true, listingId: true,
        messages: { orderBy: { createdAt: 'asc' }, take: THREAD_LIMIT, select: { id: true, senderId: true, body: true, createdAt: true, readAt: true } },
      },
    });
    if (!conv) return NextResponse.json({ success: false, error: 'Conversation not found' }, { status: 404 });
    if (!isParticipant(conv, auth.userId)) return NextResponse.json({ success: false, error: 'You do not have access to this conversation' }, { status: 403 });

    const otherId = otherParticipant(conv, auth.userId);
    await prisma.message.updateMany({ where: { conversationId: id, senderId: otherId, readAt: null }, data: { readAt: new Date() } });
    const other = await prisma.user.findUnique({ where: { id: otherId }, select: { personalProfile: { select: { name: true, username: true } } } });
    const blocked = await isBlockedEitherWay(auth.userId, otherId);
    return NextResponse.json({
      success: true,
      data: {
        id: conv.id,
        with: { name: other?.personalProfile?.name ?? null, username: other?.personalProfile?.username ?? null },
        canSend: !blocked,
        messages: conv.messages.map(m => ({ id: m.id, mine: m.senderId === auth.userId, body: m.body, createdAt: m.createdAt, readAt: m.readAt })),
      },
    });
  } catch (error) {
    logServerError('Get conversation error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
