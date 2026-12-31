import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/permissions';
import { audit } from '@/lib/admin';

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission('content:rules');
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const row = await prisma.blockedTerm.delete({ where: { id }, select: { id: true } }).catch(() => null);
  if (!row) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
  await audit(auth.userId, 'delete', 'blocked-term', id);
  return NextResponse.json({ success: true, data: { deleted: true } });
}
