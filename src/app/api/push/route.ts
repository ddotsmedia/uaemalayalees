import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { pushEnabled } from '@/lib/push';
import { logServerError } from '@/lib/error-log';

// Subscribe this browser to alerts. Returns 503 when VAPID is not configured.
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  if (!pushEnabled()) return NextResponse.json({ success: false, error: 'Alerts on this device are not available yet' }, { status: 503 });
  try {
    const input = await request.json().catch(() => null) as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | null;
    const endpoint = typeof input?.endpoint === 'string' && input.endpoint.startsWith('https://') ? input.endpoint : '';
    const p256dh = typeof input?.keys?.p256dh === 'string' ? input.keys.p256dh : '';
    const authKey = typeof input?.keys?.auth === 'string' ? input.keys.auth : '';
    if (!endpoint || !p256dh || !authKey) return NextResponse.json({ success: false, error: 'Invalid subscription' }, { status: 400 });
    await prisma.pushSubscription.upsert({
      where: { endpoint },
      create: { userId: auth.userId, endpoint, p256dh, auth: authKey },
      update: { userId: auth.userId, p256dh, auth: authKey },
    });
    return NextResponse.json({ success: true, data: { subscribed: true } }, { status: 201 });
  } catch (error) {
    logServerError('Subscribe error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const input = await request.json().catch(() => null) as { endpoint?: unknown } | null;
    const endpoint = typeof input?.endpoint === 'string' ? input.endpoint : '';
    await prisma.pushSubscription.deleteMany({ where: { endpoint, userId: auth.userId } });
    return NextResponse.json({ success: true, data: { subscribed: false } });
  } catch (error) {
    logServerError('Unsubscribe error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
