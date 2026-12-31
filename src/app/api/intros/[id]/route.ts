import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { forbidden, requireUser } from '@/lib/api-auth';
import { logServerError } from '@/lib/error-log';

// Only the mutual connection (via) can forward or decline an introduction.
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const { id } = await params;
    const intro = await prisma.introRequest.findUnique({ where: { id }, select: { viaUserId: true, status: true } });
    if (!intro) return NextResponse.json({ success: false, error: 'Introduction not found' }, { status: 404 });
    if (intro.viaUserId !== auth.userId) return forbidden('Only the introducer can respond');
    if (intro.status !== 'PENDING') return NextResponse.json({ success: false, error: 'This introduction has already been answered' }, { status: 409 });
    const input = await request.json().catch(() => null) as { action?: unknown } | null;
    if (input?.action !== 'forward' && input?.action !== 'decline') return NextResponse.json({ success: false, error: 'Action must be forward or decline' }, { status: 400 });
    const updated = await prisma.introRequest.update({ where: { id }, data: { status: input.action === 'forward' ? 'FORWARDED' : 'DECLINED' }, select: { id: true, status: true } });
    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    logServerError('Intro decision error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
