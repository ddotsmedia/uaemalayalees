import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { logServerError } from '@/lib/error-log';

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ groupId: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const { groupId } = await params;
    const group = await prisma.group.findUnique({ where: { id: groupId }, select: { id: true, joinApproval: true } });
    if (!group) {
      return NextResponse.json({ success: false, error: 'Group not found' }, { status: 404 });
    }
    const existing = await prisma.membership.findUnique({
      where: { groupId_userId: { groupId, userId: auth.userId } },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json({ success: true, data: { joined: true } });
    }
    await prisma.membership.create({ data: { groupId, userId: auth.userId, role: 'MEMBER', status: group.joinApproval ? 'PENDING' : 'ACTIVE' } });
    return NextResponse.json({ success: true, data: { joined: !group.joinApproval, pending: group.joinApproval } }, { status: 201 });
  } catch (error) {
    logServerError('Join group error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ groupId: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const { groupId } = await params;
    const mine = await prisma.membership.findUnique({
      where: { groupId_userId: { groupId, userId: auth.userId } },
      select: { id: true, role: true },
    });
    if (!mine) {
      return NextResponse.json({ success: true, data: { joined: false } });
    }
    // The last admin cannot leave while other members remain; otherwise the group would have no admin.
    if (mine.role === 'ADMIN') {
      const [admins, members] = await Promise.all([
        prisma.membership.count({ where: { groupId, role: 'ADMIN' } }),
        prisma.membership.count({ where: { groupId } }),
      ]);
      if (admins <= 1 && members > 1) {
        return NextResponse.json(
          { success: false, error: 'Make another member an admin before you leave' },
          { status: 409 }
        );
      }
    }
    await prisma.membership.delete({ where: { id: mine.id } });
    return NextResponse.json({ success: true, data: { joined: false } });
  } catch (error) {
    logServerError('Leave group error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
