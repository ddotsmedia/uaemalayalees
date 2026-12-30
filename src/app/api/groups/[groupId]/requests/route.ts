import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { forbidden, isAdminUser, requireUser } from '@/lib/api-auth';
import { audit } from '@/lib/admin';

// Only the group's creator or an admin can see and decide join requests.
async function canManage(groupId: string, userId: string): Promise<boolean> {
  const group = await prisma.group.findUnique({ where: { id: groupId }, select: { createdById: true } });
  if (!group) return false;
  return group.createdById === userId || (await isAdminUser(userId));
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ groupId: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const { groupId } = await params;
  if (!(await canManage(groupId, auth.userId))) return forbidden('Only the group owner can see join requests');
  const pending = await prisma.membership.findMany({
    where: { groupId, status: 'PENDING' },
    orderBy: { createdAt: 'asc' },
    select: { userId: true, createdAt: true, user: { select: { personalProfile: { select: { name: true, username: true } } } } },
  });
  return NextResponse.json({ success: true, data: pending });
}

const decisionSchema = z.object({ userId: z.string().min(1), decision: z.enum(['approve', 'decline']) });

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ groupId: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const { groupId } = await params;
  if (!(await canManage(groupId, auth.userId))) return forbidden('Only the group owner can decide join requests');
  const parsed = decisionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  const row = await prisma.membership.findUnique({ where: { groupId_userId: { groupId, userId: parsed.data.userId } }, select: { status: true } });
  if (!row || row.status !== 'PENDING') return NextResponse.json({ success: false, error: 'No pending request from this member' }, { status: 404 });
  if (parsed.data.decision === 'approve') {
    await prisma.membership.update({ where: { groupId_userId: { groupId, userId: parsed.data.userId } }, data: { status: 'ACTIVE' } });
  } else {
    await prisma.membership.delete({ where: { groupId_userId: { groupId, userId: parsed.data.userId } } });
  }
  await audit(auth.userId, parsed.data.decision, 'group-membership', groupId, { userId: parsed.data.userId });
  return NextResponse.json({ success: true, data: { decision: parsed.data.decision } });
}
