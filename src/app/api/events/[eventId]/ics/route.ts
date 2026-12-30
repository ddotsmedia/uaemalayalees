import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

// Calendar file (.ics) for an event, so members can add it to their own calendar.
function ics(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}
function stamp(d: Date): string {
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ eventId: string }> }) {
  const { eventId: id } = await params;
  const event = await prisma.event.findUnique({ where: { id }, select: { title: true, description: true, location: true, startsAt: true, endsAt: true } });
  if (!event) return NextResponse.json({ success: false, error: 'Event not found' }, { status: 404 });
  const end = event.endsAt ?? new Date(event.startsAt.getTime() + 2 * 3600000);
  const body = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//UAE Malayalees//Events//EN', 'BEGIN:VEVENT',
    `UID:${id}@uaemalayalees.com`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(event.startsAt)}`, `DTEND:${stamp(end)}`,
    `SUMMARY:${ics(event.title)}`, `LOCATION:${ics(event.location)}`,
    ...(event.description ? [`DESCRIPTION:${ics(event.description)}`] : []),
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  return new Response(body, { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': `attachment; filename="event-${id}.ics"`, 'Cache-Control': 'public, max-age=300' } });
}
