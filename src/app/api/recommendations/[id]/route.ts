import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { forbidden, requireUser } from '@/lib/api-auth';
import { logServerError } from '@/lib/error-log';

// The person recommended shows or hides it. The author can withdraw it while it is still PENDING.
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const { id } = await params;
    const rec = await prisma.recommendation.findUnique({ where: { id }, select: { toUserId: true } });
    if (!rec) return NextResponse.json({ success: false, error: 'Recommendation not found' }, { status: 404 });
    if (rec.toUserId !== auth.userId) return forbidden('Only the person recommended can show or hide it');
    const input = await request.json().catch(() => null) as { status?: unknown } | null;
    if (input?.status !== 'SHOWN' && input?.status !== 'HIDDEN') {
      return NextResponse.json({ success: false, error: 'Status must be SHOWN or HIDDEN' }, { status: 400 });
    }
    const updated = await prisma.recommendation.update({ where: { id }, data: { status: input.status }, select: { id: true, status: true } });
    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    logServerError('Decide recommendation error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const { id } = await params;
    const rec = await prisma.recommendation.findUnique({ where: { id }, select: { fromUserId: true, status: true } });
    if (!rec) return NextResponse.json({ success: false, error: 'Recommendation not found' }, { status: 404 });
    if (rec.fromUserId !== auth.userId) return forbidden('Only the author can withdraw it');
    if (rec.status !== 'PENDING') return NextResponse.json({ success: false, error: 'Only pending recommendations can be withdrawn' }, { status: 409 });
    await prisma.recommendation.delete({ where: { id } });
    return NextResponse.json({ success: true, data: { withdrawn: true } });
  } catch (error) {
    logServerError('Withdraw recommendation error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
