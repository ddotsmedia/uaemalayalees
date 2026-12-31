import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/api-auth';
import { logServerError } from '@/lib/error-log';

// Admins set the date (YYYY-MM-DD) or clear it. Nothing is ever filled in automatically.
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  try {
    const { slug } = await params;
    const input = await request.json().catch(() => null) as { date?: unknown; note?: unknown } | null;
    let date: Date | null = null;
    if (input?.date !== null && input?.date !== undefined && input?.date !== '') {
      if (typeof input.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
        return NextResponse.json({ success: false, error: 'Date must be YYYY-MM-DD' }, { status: 400 });
      }
      date = new Date(`${input.date}T00:00:00.000Z`);
      if (Number.isNaN(date.getTime())) return NextResponse.json({ success: false, error: 'Date is not valid' }, { status: 400 });
    }
    const note = typeof input?.note === 'string' ? input.note.trim().slice(0, 300) || null : null;
    const festival = await prisma.festival.update({ where: { slug }, data: { date, note }, select: { slug: true, date: true } });
    await prisma.auditLog.create({ data: { userId: auth.userId, action: 'update', resource: 'festival', resourceId: slug, changes: { date: date?.toISOString() ?? null } } });
    return NextResponse.json({ success: true, data: festival });
  } catch (error) {
    logServerError('Set festival date error:', error);
    return NextResponse.json({ success: false, error: 'Festival not found' }, { status: 404 });
  }
}
