import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/api-auth';

// Suspend or restore a member. A suspended member cannot sign in or use the site. Admins cannot suspend themselves.
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  try {
    const { userId } = await params;
    const input = await request.json().catch(() => null) as { active?: unknown } | null;
    if (typeof input?.active !== 'boolean') return NextResponse.json({ success: false, error: 'active must be true or false' }, { status: 400 });
    if (userId === auth.userId && input.active === false) return NextResponse.json({ success: false, error: 'You cannot suspend your own account' }, { status: 400 });
    const user = await prisma.user.update({ where: { id: userId }, data: { active: input.active }, select: { id: true, active: true } });
    await prisma.auditLog.create({ data: { userId: auth.userId, action: input.active ? 'restore' : 'suspend', resource: 'user', resourceId: userId } });
    return NextResponse.json({ success: true, data: user });
  } catch (error) {
    console.error('Suspend user error:', error);
    return NextResponse.json({ success: false, error: 'Member not found' }, { status: 404 });
  }
}
