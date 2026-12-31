import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { logServerError } from '@/lib/error-log';

const rsvpSchema = z.object({ status: z.enum(['GOING', 'INTERESTED']) });

// One RSVP per person per event. The user is always the signed-in user.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const { eventId } = await params;
    const parsed = rsvpSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Choose GOING or INTERESTED' }, { status: 400 });
    }
    const event = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true } });
    if (!event) {
      return NextResponse.json({ success: false, error: 'Event not found' }, { status: 404 });
    }
    const rsvp = await prisma.rsvp.upsert({
      where: { eventId_userId: { eventId, userId: auth.userId } },
      update: { status: parsed.data.status },
      create: { eventId, userId: auth.userId, status: parsed.data.status },
      select: { id: true, status: true },
    });
    return NextResponse.json({ success: true, data: rsvp });
  } catch (error) {
    logServerError('RSVP error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const { eventId } = await params;
    await prisma.rsvp.deleteMany({ where: { eventId, userId: auth.userId } });
    return NextResponse.json({ success: true, data: { status: null } });
  } catch (error) {
    logServerError('Remove RSVP error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
