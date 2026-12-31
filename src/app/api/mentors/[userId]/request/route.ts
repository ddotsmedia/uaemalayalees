import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { isBlockedEitherWay } from '@/lib/blocks';
import { rateLimitRequest } from '@/lib/rate-limit';
import { featureOn } from '@/lib/admin';
import { logServerError } from '@/lib/error-log';

// Ask an active mentor for mentorship. The mentor's capacity is checked against accepted requests.
export async function POST(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    if (!(await featureOn('mentorship'))) return NextResponse.json({ success: false, error: 'Mentorship is paused right now' }, { status: 503 });
    const limited = await rateLimitRequest(request, 'mentor:request', 10, 86400);
    if (limited) return limited;
    const { userId: mentorId } = await params;
    if (mentorId === auth.userId) return NextResponse.json({ success: false, error: 'You cannot ask yourself' }, { status: 400 });
    const input = await request.json().catch(() => null) as { note?: unknown } | null;
    const note = typeof input?.note === 'string' ? input.note.trim() : '';
    if (note.length < 20 || note.length > 500) return NextResponse.json({ success: false, error: 'Write 20 to 500 characters' }, { status: 400 });
    const mentor = await prisma.mentorProfile.findUnique({ where: { userId: mentorId }, select: { active: true, capacity: true } });
    if (!mentor?.active) return NextResponse.json({ success: false, error: 'This mentor is not taking requests' }, { status: 404 });
    if (await isBlockedEitherWay(auth.userId, mentorId)) return NextResponse.json({ success: false, error: 'You cannot ask this mentor' }, { status: 403 });
    const accepted = await prisma.mentorRequest.count({ where: { mentorId, status: 'ACCEPTED' } });
    if (accepted >= mentor.capacity) return NextResponse.json({ success: false, error: 'This mentor is fully booked' }, { status: 409 });
    const existing = await prisma.mentorRequest.findUnique({ where: { mentorId_menteeId: { mentorId, menteeId: auth.userId } }, select: { id: true } });
    if (existing) return NextResponse.json({ success: false, error: 'You have already asked this mentor' }, { status: 409 });
    const row = await prisma.mentorRequest.create({ data: { mentorId, menteeId: auth.userId, note }, select: { id: true, status: true } });
    return NextResponse.json({ success: true, data: row }, { status: 201 });
  } catch (error) {
    logServerError('Mentor request error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
