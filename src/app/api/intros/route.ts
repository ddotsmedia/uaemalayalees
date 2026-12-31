import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { isBlockedEitherWay } from '@/lib/blocks';
import { rateLimitRequest } from '@/lib/rate-limit';
import { connectionIds } from '@/lib/network';
import { publishToUser } from '@/lib/realtime';
import { featureOn } from '@/lib/admin';
import { logServerError } from '@/lib/error-log';

const introSchema = z.object({
  viaUserId: z.string().min(1),
  toUserId: z.string().min(1),
  note: z.string().trim().min(20, 'Write at least 20 characters').max(500),
});

// Warm introduction: I ask a mutual connection (via) to introduce me to someone they are connected to (to).
export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const [asked, toForward] = await Promise.all([
    prisma.introRequest.findMany({ where: { fromUserId: auth.userId }, orderBy: { createdAt: 'desc' }, take: 50, select: { id: true, status: true, note: true, createdAt: true, toUser: { select: { personalProfile: { select: { name: true, username: true } } } } } }),
    prisma.introRequest.findMany({ where: { viaUserId: auth.userId, status: 'PENDING' }, orderBy: { createdAt: 'desc' }, take: 50, select: { id: true, note: true, createdAt: true, fromUser: { select: { personalProfile: { select: { name: true } } } }, toUser: { select: { personalProfile: { select: { name: true } } } } } }),
  ]);
  return NextResponse.json({ success: true, data: { asked, toForward } });
}

export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    if (!(await featureOn('introductions'))) return NextResponse.json({ success: false, error: 'Introductions are paused right now' }, { status: 503 });
    const limited = await rateLimitRequest(request, 'intros:create', 10, 86400);
    if (limited) return limited;
    const parsed = introSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
    const { viaUserId, toUserId, note } = parsed.data;
    if (toUserId === auth.userId || viaUserId === auth.userId || viaUserId === toUserId) {
      return NextResponse.json({ success: false, error: 'Choose a mutual connection and a different person' }, { status: 400 });
    }
    const mine = new Set(await connectionIds(auth.userId));
    const viasConnections = new Set(await connectionIds(viaUserId));
    if (!mine.has(viaUserId) || !viasConnections.has(toUserId)) {
      return NextResponse.json({ success: false, error: 'The introducer must be connected to you and to this person' }, { status: 400 });
    }
    if (await isBlockedEitherWay(auth.userId, toUserId) || await isBlockedEitherWay(auth.userId, viaUserId)) {
      return NextResponse.json({ success: false, error: 'This introduction is not possible' }, { status: 403 });
    }
    const intro = await prisma.introRequest.create({ data: { fromUserId: auth.userId, viaUserId, toUserId, note }, select: { id: true, status: true } });
    publishToUser(viaUserId, { type: 'alert', kind: 'intro' });
    return NextResponse.json({ success: true, data: intro }, { status: 201 });
  } catch (error) {
    logServerError('Intro error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
