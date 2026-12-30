import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { featureOn } from '@/lib/admin';
import { isParticipant, otherParticipant } from '@/lib/messages';
import { publishToUser } from '@/lib/realtime';
import { rateLimitRequest } from '@/lib/rate-limit';

// "Typing" signal for the other participant. Not stored; the client sends it at most every few seconds.
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = await rateLimitRequest(request, 'messages:typing', 600, 3600);
  if (limited) return limited;
  if (!(await featureOn('messages'))) return NextResponse.json({ success: false, error: 'Messaging is paused right now' }, { status: 503 });
  const { id } = await params;
  const conv = await prisma.conversation.findUnique({ where: { id }, select: { userAId: true, userBId: true } });
  if (!conv) return NextResponse.json({ success: false, error: 'Conversation not found' }, { status: 404 });
  if (!isParticipant(conv, auth.userId)) return NextResponse.json({ success: false, error: 'You do not have access to this conversation' }, { status: 403 });
  publishToUser(otherParticipant(conv, auth.userId), { type: 'typing', conversationId: id });
  return NextResponse.json({ success: true, data: { sent: true } });
}
