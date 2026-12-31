import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { isBlockedEitherWay } from '@/lib/blocks';
import { rateLimitRequest } from '@/lib/rate-limit';
import { logServerError } from '@/lib/error-log';

// Endorse one skill on someone's profile. One endorsement per person per skill.
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const limited = await rateLimitRequest(request, 'endorse:create', 60, 3600);
    if (limited) return limited;
    const input = await request.json().catch(() => null) as { skillId?: unknown } | null;
    const skillId = typeof input?.skillId === 'string' ? input.skillId : '';
    if (!skillId) return NextResponse.json({ success: false, error: 'Choose a skill to endorse' }, { status: 400 });
    const skill = await prisma.skill.findUnique({ where: { id: skillId }, select: { id: true, profile: { select: { userId: true } } } });
    if (!skill) return NextResponse.json({ success: false, error: 'Skill not found' }, { status: 404 });
    if (skill.profile.userId === auth.userId) return NextResponse.json({ success: false, error: 'You cannot endorse your own skills' }, { status: 400 });
    if (await isBlockedEitherWay(auth.userId, skill.profile.userId)) return NextResponse.json({ success: false, error: 'You cannot endorse this member' }, { status: 403 });
    await prisma.endorsement.upsert({
      where: { skillId_fromUserId: { skillId, fromUserId: auth.userId } },
      create: { skillId, fromUserId: auth.userId },
      update: {},
    });
    return NextResponse.json({ success: true, data: { endorsed: true } }, { status: 201 });
  } catch (error) {
    logServerError('Endorse error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const input = await request.json().catch(() => null) as { skillId?: unknown } | null;
    const skillId = typeof input?.skillId === 'string' ? input.skillId : '';
    if (!skillId) return NextResponse.json({ success: false, error: 'Invalid request' }, { status: 400 });
    await prisma.endorsement.deleteMany({ where: { skillId, fromUserId: auth.userId } });
    return NextResponse.json({ success: true, data: { endorsed: false } });
  } catch (error) {
    logServerError('Remove endorsement error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
