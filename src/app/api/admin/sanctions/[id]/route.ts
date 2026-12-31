import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/permissions';
import { audit } from '@/lib/admin';

// Lifts a warning or suspension. Lifting a suspension restores the account when no other suspension is open.
export async function PATCH(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission('member:suspend');
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const sanction = await prisma.userSanction.findUnique({ where: { id }, select: { id: true, userId: true, kind: true, revokedAt: true } });
  if (!sanction) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
  if (sanction.revokedAt) return NextResponse.json({ success: false, error: 'Already lifted' }, { status: 409 });
  const now = new Date();
  await prisma.$transaction(async tx => {
    await tx.userSanction.update({ where: { id }, data: { revokedAt: now } });
    if (sanction.kind === 'SUSPEND') {
      const open = await tx.userSanction.count({ where: { userId: sanction.userId, kind: 'SUSPEND', revokedAt: null } });
      if (open === 0) await tx.user.update({ where: { id: sanction.userId }, data: { active: true } });
    }
  });
  await audit(auth.userId, 'lift', sanction.kind === 'WARN' ? 'warn' : 'suspend', sanction.userId, { sanction: id });
  return NextResponse.json({ success: true, data: { id, liftedAt: now } });
}
