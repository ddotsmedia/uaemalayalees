import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/permissions';
import { audit } from '@/lib/admin';

// Joins through one invite link (names only, for staff).
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission('settings');
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const joins = await prisma.inviteUse.findMany({ where: { inviteId: id }, orderBy: { createdAt: 'desc' }, take: 500, select: { createdAt: true, user: { select: { personalProfile: { select: { name: true } } } } } });
  return NextResponse.json({ success: true, data: joins.map(j => ({ at: j.createdAt, name: j.user.personalProfile?.name ?? null })) });
}

// Revoke an invite. Joins already made are kept.
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission('settings');
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const row = await prisma.inviteLink.update({ where: { id }, data: { revokedAt: new Date() }, select: { id: true } }).catch(() => null);
  if (!row) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
  await audit(auth.userId, 'revoke', 'invite', id);
  return NextResponse.json({ success: true, data: { revoked: true } });
}
