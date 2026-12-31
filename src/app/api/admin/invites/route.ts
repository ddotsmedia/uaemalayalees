import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/permissions';
import { audit } from '@/lib/admin';
import { newInviteCode } from '@/lib/invites';

// Invite links: a limit on uses and an expiry. Staff with settings access create and revoke them.
export async function GET() {
  const auth = await requirePermission('settings');
  if (!auth.ok) return auth.response;
  const rows = await prisma.inviteLink.findMany({ orderBy: { createdAt: 'desc' }, take: 100, select: { id: true, code: true, maxUses: true, uses: true, expiresAt: true, revokedAt: true, createdAt: true } });
  return NextResponse.json({ success: true, data: rows });
}

const schema = z.object({ maxUses: z.number().int().min(1).max(500), days: z.number().int().min(1).max(90) });

export async function POST(request: NextRequest) {
  const auth = await requirePermission('settings');
  if (!auth.ok) return auth.response;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  const code = newInviteCode();
  const row = await prisma.inviteLink.create({
    data: { code, createdById: auth.userId, maxUses: parsed.data.maxUses, expiresAt: new Date(Date.now() + parsed.data.days * 86400000) },
    select: { id: true, code: true, maxUses: true, expiresAt: true },
  });
  await audit(auth.userId, 'create', 'invite', row.id, { maxUses: row.maxUses });
  return NextResponse.json({ success: true, data: row }, { status: 201 });
}
