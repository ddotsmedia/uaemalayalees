import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { forbidden, requireUser } from '@/lib/api-auth';
import { logServerError } from '@/lib/error-log';

// Only the receiver of a request can accept, reject or block it.
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ connectionId: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const { connectionId } = await params;
    const body = await request.json().catch(() => null);
    const action = body?.action;

    if (!['accept', 'reject', 'block'].includes(action)) {
      return NextResponse.json({ success: false, error: 'Invalid action' }, { status: 400 });
    }

    const existing = await prisma.connection.findUnique({
      where: { id: connectionId },
      select: { id: true, receiverId: true },
    });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Connection not found' }, { status: 404 });
    }
    if (existing.receiverId !== auth.userId) {
      return forbidden('Only the person who received this request can respond to it');
    }

    if (action === 'reject') {
      await prisma.connection.delete({ where: { id: connectionId } });
      return NextResponse.json({ success: true, data: { id: connectionId, status: 'REJECTED' } });
    }

    const connection = await prisma.connection.update({
      where: { id: connectionId },
      data: { status: action === 'accept' ? 'ACCEPTED' : 'BLOCKED' },
      select: { id: true, status: true, initiatorId: true, receiverId: true, updatedAt: true },
    });
    return NextResponse.json({ success: true, data: connection });
  } catch (error) {
    logServerError('Update connection error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

// The sender can withdraw a pending request; either side can remove an accepted connection.
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ connectionId: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const { connectionId } = await params;
    const { count } = await prisma.connection.deleteMany({
      where: {
        id: connectionId,
        OR: [
          { status: 'PENDING', initiatorId: auth.userId },
          { status: 'ACCEPTED', OR: [{ initiatorId: auth.userId }, { receiverId: auth.userId }] },
        ],
      },
    });
    if (!count) return NextResponse.json({ success: false, error: 'Connection not found' }, { status: 404 });
    return NextResponse.json({ success: true, data: { id: connectionId } });
  } catch (error) {
    logServerError('Delete connection error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
