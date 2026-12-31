import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/api-auth';
import { wouldRemoveLastAdmin } from '@/lib/admin-guards';
import { audit } from '@/lib/admin';
import { logServerError } from '@/lib/error-log';

const patchSchema = z.object({
  active: z.boolean().optional(),
  role: z.enum(['USER', 'MODERATOR', 'ADMIN']).optional(),
  verified: z.boolean().optional(),
});

// Admin changes to one member. Nobody changes their own role or suspends themselves; the last admin cannot be demoted or suspended.
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  try {
    const { userId } = await params;
    const parsed = patchSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
    const data = parsed.data;
    if (Object.keys(data).length === 0) return NextResponse.json({ success: false, error: 'Nothing to change' }, { status: 400 });
    const target = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true, active: true } });
    if (!target) return NextResponse.json({ success: false, error: 'Member not found' }, { status: 404 });

    const isSelf = userId === auth.userId;
    if (isSelf && (data.role !== undefined || data.active === false)) {
      return NextResponse.json({ success: false, error: 'You cannot change your own role or suspend yourself' }, { status: 400 });
    }
    const demotes = data.role !== undefined && data.role !== 'ADMIN' && target.role === 'ADMIN';
    const suspends = data.active === false && target.active;
    if ((demotes || suspends) && await wouldRemoveLastAdmin(userId)) {
      return NextResponse.json({ success: false, error: 'The last active admin cannot be demoted or suspended' }, { status: 409 });
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { ...(data.active !== undefined ? { active: data.active } : {}), ...(data.role !== undefined ? { role: data.role } : {}) },
      select: { id: true, role: true, active: true },
    });
    if (data.verified !== undefined) {
      await prisma.personalProfile.updateMany({ where: { userId }, data: { verified: data.verified } });
    }
    await audit(auth.userId, 'update', 'user', userId, { ...data });
    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    logServerError('Admin update member error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

// Permanent delete. Requires typing DELETE in the request. The last admin and the admin themselves cannot be deleted.
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  try {
    const { userId } = await params;
    const body = await request.json().catch(() => null) as { confirm?: unknown } | null;
    if (body?.confirm !== 'DELETE') return NextResponse.json({ success: false, error: 'Type DELETE to confirm' }, { status: 400 });
    if (userId === auth.userId) return NextResponse.json({ success: false, error: 'You cannot delete your own account here' }, { status: 400 });
    if (await wouldRemoveLastAdmin(userId)) return NextResponse.json({ success: false, error: 'The last active admin cannot be deleted' }, { status: 409 });
    const exists = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!exists) return NextResponse.json({ success: false, error: 'Member not found' }, { status: 404 });
    await audit(auth.userId, 'delete', 'user', userId);
    await prisma.user.delete({ where: { id: userId } });
    return NextResponse.json({ success: true, data: { deleted: true } });
  } catch (error) {
    logServerError('Admin delete member error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
