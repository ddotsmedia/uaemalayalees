import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { isBlockedEitherWay } from '@/lib/blocks';
import { rateLimitRequest } from '@/lib/rate-limit';
import { RECOMMENDATION_MAX, RECOMMENDATION_MIN } from '@/lib/trust';

// A written recommendation. It stays PENDING until the recipient approves it; only approved ones show on the profile.
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const limited = await rateLimitRequest(request, 'recommendations:create', 10, 86400);
    if (limited) return limited;
    const input = await request.json().catch(() => null) as { recipientUserId?: unknown; body?: unknown } | null;
    const recipientUserId = typeof input?.recipientUserId === 'string' ? input.recipientUserId : '';
    const body = typeof input?.body === 'string' ? input.body.trim() : '';
    if (!recipientUserId) return NextResponse.json({ success: false, error: 'Choose a member' }, { status: 400 });
    if (recipientUserId === auth.userId) return NextResponse.json({ success: false, error: 'You cannot recommend yourself' }, { status: 400 });
    if (body.length < RECOMMENDATION_MIN || body.length > RECOMMENDATION_MAX) {
      return NextResponse.json({ success: false, error: `Recommendations are ${RECOMMENDATION_MIN}–${RECOMMENDATION_MAX} characters` }, { status: 400 });
    }
    const target = await prisma.user.findUnique({ where: { id: recipientUserId }, select: { personalProfile: { select: { id: true } } } });
    if (!target?.personalProfile) return NextResponse.json({ success: false, error: 'Member not found' }, { status: 404 });
    if (await isBlockedEitherWay(auth.userId, recipientUserId)) return NextResponse.json({ success: false, error: 'You cannot recommend this member' }, { status: 403 });
    const rec = await prisma.recommendation.create({
      data: { authorId: auth.userId, recipientId: recipientUserId, body },
      select: { id: true, status: true },
    });
    return NextResponse.json({ success: true, data: rec }, { status: 201 });
  } catch (error) {
    console.error('Recommend error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
