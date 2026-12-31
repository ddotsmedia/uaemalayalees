import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/permissions';
import { audit } from '@/lib/admin';

// Signs the member out everywhere. Takes effect on their next request; they can sign in again afterwards.
export async function POST(_request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const auth = await requirePermission('member:revoke');
  if (!auth.ok) return auth.response;
  const { userId } = await params;
  if (userId === auth.userId) return NextResponse.json({ success: false, error: 'You cannot sign yourself out from here' }, { status: 400 });
  const row = await prisma.user.update({ where: { id: userId }, data: { sessionsRevokedAt: new Date() }, select: { id: true, sessionsRevokedAt: true } }).catch(() => null);
  if (!row) return NextResponse.json({ success: false, error: 'Member not found' }, { status: 404 });
  await audit(auth.userId, 'revoke-sessions', 'user', userId);
  return NextResponse.json({ success: true, data: { revokedAt: row.sessionsRevokedAt } });
}
