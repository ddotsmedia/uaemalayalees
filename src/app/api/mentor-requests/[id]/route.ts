import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { forbidden, requireUser } from '@/lib/api-auth';
import { logServerError } from '@/lib/error-log';

// The mentor accepts or declines. Acceptance is refused when the mentor is already at capacity.
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const { id } = await params;
    const row = await prisma.mentorRequest.findUnique({ where: { id }, select: { mentorId: true, status: true } });
    if (!row) return NextResponse.json({ success: false, error: 'Request not found' }, { status: 404 });
    if (row.mentorId !== auth.userId) return forbidden('Only the mentor can respond');
    if (row.status !== 'PENDING') return NextResponse.json({ success: false, error: 'Already answered' }, { status: 409 });
    const input = await request.json().catch(() => null) as { status?: unknown } | null;
    if (input?.status !== 'ACCEPTED' && input?.status !== 'DECLINED') return NextResponse.json({ success: false, error: 'Status must be ACCEPTED or DECLINED' }, { status: 400 });
    if (input.status === 'ACCEPTED') {
      const [profile, accepted] = await Promise.all([
        prisma.mentorProfile.findUnique({ where: { userId: auth.userId }, select: { capacity: true } }),
        prisma.mentorRequest.count({ where: { mentorId: auth.userId, status: 'ACCEPTED' } }),
      ]);
      if (profile && accepted >= profile.capacity) return NextResponse.json({ success: false, error: 'You are at capacity' }, { status: 409 });
    }
    const updated = await prisma.mentorRequest.update({ where: { id }, data: { status: input.status }, select: { id: true, status: true } });
    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    logServerError('Mentor decision error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
