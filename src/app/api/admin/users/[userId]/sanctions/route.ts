import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requirePermission, type Permission } from '@/lib/permissions';
import { wouldRemoveLastAdmin } from '@/lib/admin-guards';
import { audit } from '@/lib/admin';

const schema = z.object({
  kind: z.enum(['WARN', 'SUSPEND']),
  reason: z.string().trim().min(10, 'Give a reason of at least 10 characters').max(500),
  days: z.number().int().min(1).max(365).nullable().optional(),
});

// A warning is recorded for the member to see in their history. A suspension signs them out at once; with days it ends on its own.
export async function POST(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  const needed: Permission = parsed.data.kind === 'WARN' ? 'member:warn' : 'member:suspend';
  const auth = await requirePermission(needed);
  if (!auth.ok) return auth.response;
  const { userId } = await params;
  const target = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true, active: true } });
  if (!target) return NextResponse.json({ success: false, error: 'Member not found' }, { status: 404 });

  if (parsed.data.kind === 'SUSPEND') {
    if (userId === auth.userId) return NextResponse.json({ success: false, error: 'You cannot suspend yourself' }, { status: 400 });
    if (target.role === 'ADMIN') return NextResponse.json({ success: false, error: 'Admins cannot be suspended from here' }, { status: 400 });
    if (target.active && await wouldRemoveLastAdmin(userId)) return NextResponse.json({ success: false, error: 'The last active admin cannot be suspended' }, { status: 409 });
  }

  const endsAt = parsed.data.kind === 'SUSPEND' && parsed.data.days ? new Date(Date.now() + parsed.data.days * 86400000) : null;
  const sanction = await prisma.$transaction(async tx => {
    const row = await tx.userSanction.create({
      data: { userId, kind: parsed.data.kind, reason: parsed.data.reason, endsAt, createdById: auth.userId },
      select: { id: true, kind: true, endsAt: true },
    });
    if (parsed.data.kind === 'SUSPEND') await tx.user.update({ where: { id: userId }, data: { active: false } });
    return row;
  });
  await audit(auth.userId, parsed.data.kind === 'WARN' ? 'warn' : 'suspend', 'user', userId, { sanction: sanction.id, endsAt: endsAt?.toISOString() ?? null });
  return NextResponse.json({ success: true, data: sanction }, { status: 201 });
}
