import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { forbidden, isAdminUser, requireUser } from '@/lib/api-auth';
import { canManageEvent } from '@/lib/community-access';
import { EMIRATE_SLUGS } from '@/lib/community';
import { logServerError } from '@/lib/error-log';

const updateSchema = z.object({
  title: z.string().trim().min(3).max(120).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  location: z.string().trim().min(2).max(200).optional(),
  emirate: z.enum(EMIRATE_SLUGS).optional(),
  kind: z.enum(['EVENT', 'FESTIVAL']).optional(),
  startsAt: z.string().refine(v => !Number.isNaN(Date.parse(v)), 'Invalid start date').optional(),
  endsAt: z.string().refine(v => !Number.isNaN(Date.parse(v)), 'Invalid end date').nullable().optional(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const { eventId } = await params;
    const exists = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true } });
    if (!exists) return NextResponse.json({ success: false, error: 'Event not found' }, { status: 404 });
    if (!(await canManageEvent(auth.userId, eventId))) return forbidden('Only the organiser or a group admin can edit this event');

    const parsed = updateSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
    }
    const { startsAt, endsAt, kind, ...rest } = parsed.data;
    if (kind === 'FESTIVAL' && !(await isAdminUser(auth.userId))) {
      return forbidden('Only admins can mark an event as a festival');
    }
    const updated = await prisma.event.update({
      where: { id: eventId },
      data: {
        ...rest,
        ...(kind ? { kind } : {}),
        ...(startsAt ? { startsAt: new Date(startsAt) } : {}),
        ...(endsAt !== undefined ? { endsAt: endsAt ? new Date(endsAt) : null } : {}),
      },
      select: { id: true, title: true, kind: true, emirate: true, location: true, startsAt: true },
    });
    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    logServerError('Update event error:', error);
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
    const exists = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true } });
    if (!exists) return NextResponse.json({ success: false, error: 'Event not found' }, { status: 404 });
    if (!(await canManageEvent(auth.userId, eventId))) return forbidden('Only the organiser or a group admin can delete this event');
    await prisma.event.delete({ where: { id: eventId } });
    return NextResponse.json({ success: true, data: { deleted: true } });
  } catch (error) {
    logServerError('Delete event error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
