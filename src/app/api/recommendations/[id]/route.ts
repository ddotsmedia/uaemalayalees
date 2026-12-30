import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { forbidden, requireUser } from '@/lib/api-auth';

// The recipient approves or rejects. The author can withdraw a pending one.
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const { id } = await params;
    const rec = await prisma.recommendation.findUnique({ where: { id }, select: { recipientId: true } });
    if (!rec) return NextResponse.json({ success: false, error: 'Recommendation not found' }, { status: 404 });
    if (rec.recipientId !== auth.userId) return forbidden('Only the person recommended can approve or reject it');
    const input = await request.json().catch(() => null) as { status?: unknown } | null;
    if (input?.status !== 'APPROVED' && input?.status !== 'REJECTED') {
      return NextResponse.json({ success: false, error: 'Status must be APPROVED or REJECTED' }, { status: 400 });
    }
    const updated = await prisma.recommendation.update({ where: { id }, data: { status: input.status, decidedAt: new Date() }, select: { id: true, status: true } });
    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    console.error('Decide recommendation error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const { id } = await params;
    const rec = await prisma.recommendation.findUnique({ where: { id }, select: { authorId: true, status: true } });
    if (!rec) return NextResponse.json({ success: false, error: 'Recommendation not found' }, { status: 404 });
    if (rec.authorId !== auth.userId) return forbidden('Only the author can withdraw it');
    if (rec.status !== 'PENDING') return NextResponse.json({ success: false, error: 'Only pending recommendations can be withdrawn' }, { status: 409 });
    await prisma.recommendation.delete({ where: { id } });
    return NextResponse.json({ success: true, data: { withdrawn: true } });
  } catch (error) {
    console.error('Withdraw recommendation error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
