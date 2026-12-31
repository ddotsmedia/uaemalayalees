import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { rateLimitRequest } from '@/lib/rate-limit';
import { featureOn } from '@/lib/admin';
import { logServerError } from '@/lib/error-log';

// One vote per member per poll. Votes stop when the poll closes. The author of a poll may vote too.
export async function POST(request: NextRequest, { params }: { params: Promise<{ pollId: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    if (!(await featureOn('polls'))) return NextResponse.json({ success: false, error: 'Polls are paused right now' }, { status: 503 });
    const limited = await rateLimitRequest(request, 'polls:vote', 60, 3600);
    if (limited) return limited;
    const { pollId } = await params;
    const input = await request.json().catch(() => null) as { optionId?: unknown } | null;
    const optionId = typeof input?.optionId === 'string' ? input.optionId : '';
    if (!optionId) return NextResponse.json({ success: false, error: 'Choose an option' }, { status: 400 });
    const poll = await prisma.poll.findUnique({ where: { id: pollId }, select: { closesAt: true, post: { select: { authorId: true, deletedAt: true } } } });
    if (!poll || poll.post.deletedAt) return NextResponse.json({ success: false, error: 'Poll not found' }, { status: 404 });
    if (poll.closesAt.getTime() <= Date.now()) return NextResponse.json({ success: false, error: 'This poll has closed' }, { status: 409 });
    const option = await prisma.pollOption.findFirst({ where: { id: optionId, pollId }, select: { id: true } });
    if (!option) return NextResponse.json({ success: false, error: 'Option not found' }, { status: 404 });
    const already = await prisma.pollVote.findUnique({ where: { pollId_userId: { pollId, userId: auth.userId } }, select: { id: true } });
    if (already) return NextResponse.json({ success: false, error: 'You have already voted' }, { status: 409 });
    await prisma.pollVote.create({ data: { pollId, optionId, userId: auth.userId } });
    return NextResponse.json({ success: true, data: { voted: true } }, { status: 201 });
  } catch (error) {
    logServerError('Vote error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
