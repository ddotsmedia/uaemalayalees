import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/api-auth';
import { audit } from '@/lib/admin';

// Turn an announcement's banner on or off.
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const body = await request.json().catch(() => null) as { active?: unknown } | null;
  if (typeof body?.active !== 'boolean') return NextResponse.json({ success: false, error: 'active must be true or false' }, { status: 400 });
  const row = await prisma.announcement.update({ where: { id }, data: { active: body.active }, select: { id: true, active: true } }).catch(() => null);
  if (!row) return NextResponse.json({ success: false, error: 'Announcement not found' }, { status: 404 });
  await audit(auth.userId, 'update', 'announcement', id, { active: body.active });
  return NextResponse.json({ success: true, data: row });
}
