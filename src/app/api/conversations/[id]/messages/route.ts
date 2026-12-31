import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { isBlockedEitherWay } from '@/lib/blocks';
import { rateLimitRequest } from '@/lib/rate-limit';
import { MESSAGE_RATE, isParticipant, otherParticipant, validateBody } from '@/lib/messages';
import { notifyNewMessage } from '@/lib/push';
import { publishToUser } from '@/lib/realtime';
import { featureOn } from '@/lib/admin';
import { logServerError } from '@/lib/error-log';
import { blockedWordAction, BLOCKED_TEXT_MESSAGE } from '@/lib/blocked';

// Send a message in an existing conversation. Blocked pairs cannot send.
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const { id } = await params;
    if (!(await featureOn('messages'))) return NextResponse.json({ success: false, error: 'Messaging is paused right now' }, { status: 503 });
    const limited = await rateLimitRequest(request, 'messages:send', MESSAGE_RATE.limit, MESSAGE_RATE.windowSeconds);
    if (limited) return limited;
    const conv = await prisma.conversation.findUnique({ where: { id }, select: { id: true, userAId: true, userBId: true } });
    if (!conv) return NextResponse.json({ success: false, error: 'Conversation not found' }, { status: 404 });
    if (!isParticipant(conv, auth.userId)) return NextResponse.json({ success: false, error: 'You do not have access to this conversation' }, { status: 403 });
    const otherId = otherParticipant(conv, auth.userId);
    if (await isBlockedEitherWay(auth.userId, otherId)) return NextResponse.json({ success: false, error: 'You cannot message this member' }, { status: 403 });

    const input = await request.json().catch(() => null) as { body?: unknown } | null;
    const checked = validateBody(input?.body);
    if (!checked.ok) return NextResponse.json({ success: false, error: checked.error }, { status: 400 });

    const blockedAction = await blockedWordAction(checked.body);
    if (blockedAction) return NextResponse.json({ success: false, error: BLOCKED_TEXT_MESSAGE }, { status: 400 });
    const message = await prisma.$transaction(async tx => {
      const m = await tx.message.create({ data: { conversationId: id, senderId: auth.userId, body: checked.body }, select: { id: true, body: true, createdAt: true } });
      await tx.conversation.update({ where: { id }, data: { lastMessageAt: m.createdAt } });
      return m;
    });
    void notifyNewMessage(otherId, id);
    publishToUser(otherId, { type: 'message', conversationId: id });
    return NextResponse.json({ success: true, data: { id: message.id, mine: true, body: message.body, createdAt: message.createdAt } }, { status: 201 });
  } catch (error) {
    logServerError('Send message error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
