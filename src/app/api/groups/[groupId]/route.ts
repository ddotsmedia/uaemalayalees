import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { forbidden, requireUser } from '@/lib/api-auth';
import { canManageGroup } from '@/lib/community-access';
import { EMIRATE_SLUGS } from '@/lib/community';
import { logServerError } from '@/lib/error-log';

const updateSchema = z.object({
  name: z.string().trim().min(3).max(80).optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  emirate: z.enum(EMIRATE_SLUGS).optional(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ groupId: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const { groupId } = await params;
    const group = await prisma.group.findUnique({ where: { id: groupId }, select: { id: true } });
    if (!group) return NextResponse.json({ success: false, error: 'Group not found' }, { status: 404 });
    if (!(await canManageGroup(auth.userId, groupId))) return forbidden('Only group admins can edit this group');

    const parsed = updateSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
    }
    const updated = await prisma.group.update({
      where: { id: groupId },
      data: parsed.data,
      select: { id: true, name: true, description: true, emirate: true },
    });
    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    logServerError('Update group error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

// Deleting a group removes its memberships; its events stay, without a group.
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ groupId: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const { groupId } = await params;
    const group = await prisma.group.findUnique({ where: { id: groupId }, select: { id: true } });
    if (!group) return NextResponse.json({ success: false, error: 'Group not found' }, { status: 404 });
    if (!(await canManageGroup(auth.userId, groupId))) return forbidden('Only group admins can delete this group');

    await prisma.group.delete({ where: { id: groupId } });
    return NextResponse.json({ success: true, data: { deleted: true } });
  } catch (error) {
    logServerError('Delete group error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
