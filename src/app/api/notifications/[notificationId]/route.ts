import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { forbidden, requireUser } from '@/lib/api-auth';
import { logServerError } from '@/lib/error-log';

// Checks that the notification exists and belongs to the signed-in user.
async function ownedNotification(notificationId: string, userId: string) {
  const notification = await prisma.notification.findUnique({
    where: { id: notificationId },
    select: { id: true, recipientId: true },
  });
  if (!notification) return { response: NextResponse.json({ success: false, error: 'Notification not found' }, { status: 404 }) };
  if (notification.recipientId !== userId) return { response: forbidden('This notification belongs to someone else') };
  return { response: null };
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ notificationId: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const { notificationId } = await params;
    const body = await request.json().catch(() => null);
    if (typeof body?.read !== 'boolean') {
      return NextResponse.json({ success: false, error: 'Missing read status' }, { status: 400 });
    }

    const check = await ownedNotification(notificationId, auth.userId);
    if (check.response) return check.response;

    const notification = await prisma.notification.update({
      where: { id: notificationId },
      data: { read: body.read },
      select: { id: true, read: true },
    });
    return NextResponse.json({ success: true, data: notification });
  } catch (error) {
    logServerError('Notification update error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ notificationId: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const { notificationId } = await params;
    const check = await ownedNotification(notificationId, auth.userId);
    if (check.response) return check.response;

    await prisma.notification.delete({ where: { id: notificationId } });
    return NextResponse.json({ success: true, message: 'Notification deleted' });
  } catch (error) {
    logServerError('Notification delete error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
