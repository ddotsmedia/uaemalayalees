import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { logServerError } from '@/lib/error-log';

// Your blocked list (only you can see it).
export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const blocks = await prisma.block.findMany({
      where: { blockerId: auth.userId },
      select: {
        id: true,
        createdAt: true,
        blocked: { select: { id: true, personalProfile: { select: { username: true, name: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json({ success: true, data: blocks });
  } catch (error) {
    logServerError('List blocks error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

const blockSchema = z.object({ userId: z.string().min(1).max(100) });

// Blocking removes any follow or connection between the two people, in both directions.
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const parsed = blockSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ success: false, error: 'Missing user' }, { status: 400 });
    const targetId = parsed.data.userId;
    if (targetId === auth.userId) return NextResponse.json({ success: false, error: 'You cannot block yourself' }, { status: 400 });

    const target = await prisma.personalProfile.findUnique({ where: { userId: targetId }, select: { userId: true } });
    if (!target) return NextResponse.json({ success: false, error: 'Profile not found' }, { status: 404 });

    await prisma.$transaction([
      prisma.block.upsert({
        where: { blockerId_blockedId: { blockerId: auth.userId, blockedId: targetId } },
        update: {},
        create: { blockerId: auth.userId, blockedId: targetId },
      }),
      prisma.follow.deleteMany({
        where: {
          OR: [
            { followerId: auth.userId, targetPersonalProfileId: targetId },
            { followerId: targetId, targetPersonalProfileId: auth.userId },
          ],
        },
      }),
      prisma.connection.deleteMany({
        where: {
          OR: [
            { initiatorId: auth.userId, receiverId: targetId },
            { initiatorId: targetId, receiverId: auth.userId },
          ],
        },
      }),
    ]);
    return NextResponse.json({ success: true, data: { blocked: true } }, { status: 201 });
  } catch (error) {
    logServerError('Block error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
