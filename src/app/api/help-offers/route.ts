import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { rateLimitRequest } from '@/lib/rate-limit';
import { HELP_ACTIVE_LIMIT, HELP_KINDS, HELP_NOTE_MAX, HELP_NOTE_MIN } from '@/lib/trust';
import { EMIRATES } from '@/lib/constants';

// Public list of active offers. Contact is through the Message button, never a phone number.
export async function GET() {
  try {
    const offers = await prisma.helpOffer.findMany({
      where: { active: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true, kind: true, note: true, emirate: true, createdAt: true,
        user: { select: { id: true, personalProfile: { select: { name: true, username: true, verified: true } } } },
      },
    });
    return NextResponse.json({ success: true, data: offers });
  } catch (error) {
    console.error('List help offers error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const limited = await rateLimitRequest(request, 'help:create', 10, 86400);
    if (limited) return limited;
    const input = await request.json().catch(() => null) as { kind?: unknown; note?: unknown; emirate?: unknown } | null;
    const kind = typeof input?.kind === 'string' ? input.kind : '';
    const note = typeof input?.note === 'string' ? input.note.trim() : '';
    const emirate = typeof input?.emirate === 'string' && EMIRATES.some(e => e.slug === input.emirate) ? input.emirate : null;
    if (!(HELP_KINDS as readonly string[]).includes(kind)) return NextResponse.json({ success: false, error: 'Choose newcomer guidance, referrals or volunteering' }, { status: 400 });
    if (note.length < HELP_NOTE_MIN || note.length > HELP_NOTE_MAX) {
      return NextResponse.json({ success: false, error: `Notes are ${HELP_NOTE_MIN}–${HELP_NOTE_MAX} characters` }, { status: 400 });
    }
    const profile = await prisma.personalProfile.findUnique({ where: { userId: auth.userId }, select: { id: true } });
    if (!profile) return NextResponse.json({ success: false, error: 'Create your profile before offering help' }, { status: 400 });
    const active = await prisma.helpOffer.count({ where: { userId: auth.userId, active: true } });
    if (active >= HELP_ACTIVE_LIMIT) return NextResponse.json({ success: false, error: `You can have ${HELP_ACTIVE_LIMIT} active offers at a time` }, { status: 429 });
    const offer = await prisma.helpOffer.create({ data: { userId: auth.userId, kind, note, emirate }, select: { id: true, kind: true } });
    return NextResponse.json({ success: true, data: offer }, { status: 201 });
  } catch (error) {
    console.error('Create help offer error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
