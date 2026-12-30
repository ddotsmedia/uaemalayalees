import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { forbidden, isAdminUser, requireUser } from '@/lib/api-auth';

// The owner or an admin closes an offer. It is kept for the record but no longer listed.
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const { id } = await params;
    const offer = await prisma.helpOffer.findUnique({ where: { id }, select: { userId: true } });
    if (!offer) return NextResponse.json({ success: false, error: 'Offer not found' }, { status: 404 });
    if (offer.userId !== auth.userId && !(await isAdminUser(auth.userId))) return forbidden('Only the owner can close this offer');
    await prisma.helpOffer.update({ where: { id }, data: { active: false } });
    return NextResponse.json({ success: true, data: { closed: true } });
  } catch (error) {
    console.error('Close help offer error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
