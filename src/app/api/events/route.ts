import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { forbidden, isAdminUser, requireUser } from '@/lib/api-auth';
import { EMIRATE_SLUGS } from '@/lib/community';
import { logServerError } from '@/lib/error-log';

// Public list. Filters: emirate, kind (EVENT | FESTIVAL), from (ISO date, default now).
export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const emirate = sp.get('emirate');
    const kind = sp.get('kind');
    const fromParam = sp.get('from');
    const from = fromParam && !Number.isNaN(Date.parse(fromParam)) ? new Date(fromParam) : new Date();

    const events = await prisma.event.findMany({
      where: {
        startsAt: { gte: from },
        ...(emirate ? { emirate } : {}),
        ...(kind === 'EVENT' || kind === 'FESTIVAL' ? { kind } : {}),
      },
      select: {
        id: true,
        title: true,
        description: true,
        kind: true,
        emirate: true,
        location: true,
        startsAt: true,
        endsAt: true,
        group: { select: { id: true, name: true, slug: true } },
        _count: { select: { rsvps: true } },
      },
      orderBy: { startsAt: 'asc' },
      take: 100,
    });
    return NextResponse.json({ success: true, data: events });
  } catch (error) {
    logServerError('List events error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

const createSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().max(2000).optional(),
  kind: z.enum(['EVENT', 'FESTIVAL']).default('EVENT'),
  emirate: z.enum(EMIRATE_SLUGS),
  location: z.string().trim().min(2).max(200),
  startsAt: z.string().refine(v => !Number.isNaN(Date.parse(v)), 'Invalid start date'),
  endsAt: z.string().refine(v => !Number.isNaN(Date.parse(v)), 'Invalid end date').optional(),
  groupId: z.string().min(1).optional(),
});

// Festivals are created by admins only. A group event needs a group admin (or a site admin).
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const parsed = createSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
    }
    const { title, description, kind, emirate, location, startsAt, endsAt, groupId } = parsed.data;
    const start = new Date(startsAt);
    const end = endsAt ? new Date(endsAt) : null;
    if (end && end < start) {
      return NextResponse.json({ success: false, error: 'End must be after start' }, { status: 400 });
    }

    const siteAdmin = await isAdminUser(auth.userId);
    if (kind === 'FESTIVAL' && !siteAdmin) {
      return forbidden('Only admins can add festivals to the calendar');
    }
    if (groupId) {
      const membership = await prisma.membership.findUnique({
        where: { groupId_userId: { groupId, userId: auth.userId } },
        select: { role: true },
      });
      const groupAdmin = membership?.role === 'ADMIN';
      if (!groupAdmin && !siteAdmin) {
        return forbidden('Only a group admin can create events for this group');
      }
    }

    const event = await prisma.event.create({
      data: {
        title,
        description: description || null,
        kind,
        emirate,
        location,
        startsAt: start,
        endsAt: end,
        organizerId: auth.userId,
        groupId: groupId ?? null,
      },
      select: { id: true, title: true, kind: true, emirate: true, startsAt: true },
    });
    return NextResponse.json({ success: true, data: event }, { status: 201 });
  } catch (error) {
    logServerError('Create event error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
