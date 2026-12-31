import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { forbidden, requireUser } from '@/lib/api-auth';
import { logServerError } from '@/lib/error-log';

// The person asked accepts or declines the referral request.
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const { id } = await params;
    const row = await prisma.referralRequest.findUnique({ where: { id }, select: { toUserId: true, status: true } });
    if (!row) return NextResponse.json({ success: false, error: 'Request not found' }, { status: 404 });
    if (row.toUserId !== auth.userId) return forbidden('Only the person asked can respond');
    if (row.status !== 'PENDING') return NextResponse.json({ success: false, error: 'Already answered' }, { status: 409 });
    const input = await request.json().catch(() => null) as { status?: unknown } | null;
    if (input?.status !== 'ACCEPTED' && input?.status !== 'DECLINED') return NextResponse.json({ success: false, error: 'Status must be ACCEPTED or DECLINED' }, { status: 400 });
    const updated = await prisma.referralRequest.update({ where: { id }, data: { status: input.status }, select: { id: true, status: true } });
    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    logServerError('Referral decision error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
