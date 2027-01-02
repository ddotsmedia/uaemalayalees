import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';

const schema = z.object({ targetId: z.string().min(1).max(40), text: z.string().trim().max(1000) });

// A private note about another member. Only its writer can read it.
export async function PUT(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || parsed.data.targetId === auth.userId) return NextResponse.json({ success: false, error: 'Invalid input' }, { status: 400 });
  const { targetId, text } = parsed.data;
  const key = { userId: auth.userId, targetId };
  if (!text) await prisma.privateNote.deleteMany({ where: key });
  else {
    if (!(await prisma.user.findUnique({ where: { id: targetId }, select: { id: true } }))) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
    await prisma.privateNote.upsert({ where: { userId_targetId: key }, create: { ...key, text }, update: { text, updatedAt: new Date() } });
  }
  return NextResponse.json({ success: true });
}
