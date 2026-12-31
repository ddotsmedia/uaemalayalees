import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { isBlockedEitherWay } from '@/lib/blocks';
import { rateLimitRequest } from '@/lib/rate-limit';
import { RECOMMENDATION_MAX, RECOMMENDATION_MIN } from '@/lib/trust';
import { logServerError } from '@/lib/error-log';

// A written recommendation. It stays PENDING until the person recommended shows or hides it.
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const limited = await rateLimitRequest(request, 'recommendations:create', 10, 86400);
    if (limited) return limited;
    const input = await request.json().catch(() => null) as { toUserId?: unknown; body?: unknown } | null;
    const toUserId = typeof input?.toUserId === 'string' ? input.toUserId : '';
    const body = typeof input?.body === 'string' ? input.body.trim() : '';
    if (!toUserId) return NextResponse.json({ success: false, error: 'Choose a member' }, { status: 400 });
    if (toUserId === auth.userId) return NextResponse.json({ success: false, error: 'You cannot recommend yourself' }, { status: 400 });
    if (body.length < RECOMMENDATION_MIN || body.length > RECOMMENDATION_MAX) {
      return NextResponse.json({ success: false, error: `Recommendations are ${RECOMMENDATION_MIN}–${RECOMMENDATION_MAX} characters` }, { status: 400 });
    }
    const target = await prisma.user.findUnique({ where: { id: toUserId }, select: { personalProfile: { select: { id: true } } } });
    if (!target?.personalProfile) return NextResponse.json({ success: false, error: 'Member not found' }, { status: 404 });
    if (await isBlockedEitherWay(auth.userId, toUserId)) return NextResponse.json({ success: false, error: 'You cannot recommend this member' }, { status: 403 });
    const existing = await prisma.recommendation.findUnique({ where: { toUserId_fromUserId: { toUserId, fromUserId: auth.userId } }, select: { id: true } });
    if (existing) return NextResponse.json({ success: false, error: 'You have already recommended this member' }, { status: 409 });
    const rec = await prisma.recommendation.create({ data: { toUserId, fromUserId: auth.userId, body }, select: { id: true, status: true } });
    return NextResponse.json({ success: true, data: rec }, { status: 201 });
  } catch (error) {
    logServerError('Recommend error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
