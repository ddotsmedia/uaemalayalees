import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { checkRateLimit } from '@/lib/redis';
import { checkinCode, checkinOpen } from '@/lib/checkin';

const fail = (error: string, status = 400) => NextResponse.json({ success: false, error }, { status });

export async function POST(request: NextRequest, { params }: { params: Promise<{ eventId: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const { eventId } = await params;
  if (!(await checkRateLimit(`rl:checkin:${auth.userId}`, 10, 3600))) return fail('Too many attempts. Please try again later.', 429);
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { startsAt: true } });
  if (!event) return fail('Event not found', 404);
  if (!checkinOpen(event.startsAt)) return fail('Check-in is open only around the event time');
  const code = String((await request.json().catch(() => null))?.code ?? '').trim();
  if (code !== checkinCode(eventId)) return fail('That code is not right');
  const checkedInAt = new Date();
  await prisma.rsvp.upsert({
    where: { eventId_userId: { eventId, userId: auth.userId } },
    update: { status: 'GOING', checkedInAt },
    create: { eventId, userId: auth.userId, status: 'GOING', checkedInAt },
  });
  return NextResponse.json({ success: true });
}
