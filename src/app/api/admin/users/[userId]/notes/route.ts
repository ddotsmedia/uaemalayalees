import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/permissions';
import { audit } from '@/lib/admin';

// Internal notes about a member. Staff only; members never see them.
export async function GET(_request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const auth = await requirePermission('member:view');
  if (!auth.ok) return auth.response;
  const { userId } = await params;
  const notes = await prisma.adminNote.findMany({
    where: { userId }, orderBy: { createdAt: 'desc' }, take: 100,
    select: { id: true, body: true, createdAt: true, author: { select: { email: true } } },
  });
  return NextResponse.json({ success: true, data: notes });
}

const schema = z.object({ body: z.string().trim().min(2, 'Write a note').max(2000) });

export async function POST(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const auth = await requirePermission('member:note');
  if (!auth.ok) return auth.response;
  const { userId } = await params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  const exists = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (!exists) return NextResponse.json({ success: false, error: 'Member not found' }, { status: 404 });
  const note = await prisma.adminNote.create({ data: { userId, authorId: auth.userId, body: parsed.data.body }, select: { id: true, createdAt: true } });
  await audit(auth.userId, 'create', 'admin-note', note.id, { subject: userId });
  return NextResponse.json({ success: true, data: note }, { status: 201 });
}
