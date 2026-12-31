import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { isBlockedEitherWay } from '@/lib/blocks';
import { rateLimitRequest } from '@/lib/rate-limit';
import { MESSAGE_RATE, otherParticipant, pairIds, validateBody } from '@/lib/messages';
import { notifyNewMessage } from '@/lib/push';
import { publishToUser } from '@/lib/realtime';
import { featureOn } from '@/lib/admin';
import { logServerError } from '@/lib/error-log';
import { blockedWordAction, BLOCKED_TEXT_MESSAGE } from '@/lib/blocked';

// Your conversations, newest first. Only people you are talking to appear here.
export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const convs = await prisma.conversation.findMany({
      where: { OR: [{ userAId: auth.userId }, { userBId: auth.userId }] },
      orderBy: { lastMessageAt: 'desc' },
      take: 50,
      select: {
        id: true, userAId: true, userBId: true, lastMessageAt: true,
        userA: { select: { personalProfile: { select: { name: true, username: true } } } },
        userB: { select: { personalProfile: { select: { name: true, username: true } } } },
        messages: { orderBy: { createdAt: 'desc' }, take: 1, select: { body: true, senderId: true, createdAt: true } },
      },
    });
    const data = await Promise.all(convs.map(async c => {
      const otherId = otherParticipant(c, auth.userId);
      const unread = await prisma.message.count({ where: { conversationId: c.id, senderId: otherId, readAt: null } });
      const other = c.userAId === otherId ? c.userA : c.userB;
      return {
        id: c.id,
        with: { name: other.personalProfile?.name ?? null, username: other.personalProfile?.username ?? null },
        lastMessage: c.messages[0] ? { body: c.messages[0].body, mine: c.messages[0].senderId === auth.userId, createdAt: c.messages[0].createdAt } : null,
        lastMessageAt: c.lastMessageAt,
        unread,
      };
    }));
    return NextResponse.json({ success: true, data });
  } catch (error) {
    logServerError('List conversations error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

// Start a conversation with someone, sending the first message. Reuses the existing thread if there is one.
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    if (!(await featureOn('messages'))) return NextResponse.json({ success: false, error: 'Messaging is paused right now' }, { status: 503 });
    const limited = await rateLimitRequest(request, 'messages:send', MESSAGE_RATE.limit, MESSAGE_RATE.windowSeconds);
    if (limited) return limited;

    const input = await request.json().catch(() => null) as { userId?: unknown; listingId?: unknown; body?: unknown } | null;
    const userId = typeof input?.userId === 'string' ? input.userId : '';
    if (!userId) return NextResponse.json({ success: false, error: 'Choose someone to message' }, { status: 400 });
    if (userId === auth.userId) return NextResponse.json({ success: false, error: 'You cannot message yourself' }, { status: 400 });
    const checked = validateBody(input?.body);
    if (!checked.ok) return NextResponse.json({ success: false, error: checked.error }, { status: 400 });

    const target = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, personalProfile: { select: { id: true } } } });
    if (!target?.personalProfile) return NextResponse.json({ success: false, error: 'Member not found' }, { status: 404 });
    if (await isBlockedEitherWay(auth.userId, userId)) return NextResponse.json({ success: false, error: 'You cannot message this member' }, { status: 403 });

    const blockedAction = await blockedWordAction(checked.body);
    if (blockedAction) return NextResponse.json({ success: false, error: BLOCKED_TEXT_MESSAGE }, { status: 400 });
    const pair = pairIds(auth.userId, userId);
    const conv = await prisma.$transaction(async tx => {
      const existing = await tx.conversation.findUnique({ where: { userAId_userBId: pair }, select: { id: true } });
      const c = existing ?? await tx.conversation.create({ data: { ...pair, listingId: null }, select: { id: true } });
      await tx.message.create({ data: { conversationId: c.id, senderId: auth.userId, body: checked.body } });
      await tx.conversation.update({ where: { id: c.id }, data: { lastMessageAt: new Date() } });
      return c;
    });
    void notifyNewMessage(userId, conv.id);
    publishToUser(userId, { type: 'message', conversationId: conv.id });
    return NextResponse.json({ success: true, data: { id: conv.id } }, { status: 201 });
  } catch (error) {
    logServerError('Start conversation error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
