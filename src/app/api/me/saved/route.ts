import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { rateLimitRequest } from '@/lib/rate-limit';

const schema = z.object({ targetId: z.string().min(1).max(40), saved: z.boolean() });

// A member's private list of saved people. Nobody is told they were saved.
export async function PUT(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = await rateLimitRequest(request, 'people:save', 200, 3600);
  if (limited) return limited;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || parsed.data.targetId === auth.userId) return NextResponse.json({ success: false, error: 'Invalid input' }, { status: 400 });
  const { targetId, saved } = parsed.data;
  if (!saved) await prisma.savedProfile.deleteMany({ where: { userId: auth.userId, targetId } });
  else {
    if (!(await prisma.personalProfile.findUnique({ where: { userId: targetId }, select: { id: true } }))) return NextResponse.json({ success: false, error: 'Profile not found' }, { status: 404 });
    await prisma.savedProfile.upsert({ where: { userId_targetId: { userId: auth.userId, targetId } }, create: { userId: auth.userId, targetId }, update: {} });
  }
  return NextResponse.json({ success: true, data: { saved } });
}
