import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { rateLimitRequest } from '@/lib/rate-limit';
import { blockedWordAction, BLOCKED_TEXT_MESSAGE } from '@/lib/blocked';
import { EMIRATES } from '@/lib/constants';
import { HELP_KINDS } from '@/lib/help';

const schema = z.object({
  kind: z.enum(HELP_KINDS),
  emirate: z.string().refine(v => v === '' || EMIRATES.some(e => e.slug === v)),
  text: z.string().trim().min(10).max(500),
});

// A signed-in member asks the community for help.
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = await rateLimitRequest(request, 'help:create', 20, 86400);
  if (limited) return limited;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ success: false, error: 'Write at least 10 characters' }, { status: 400 });
  if (await blockedWordAction(parsed.data.text)) return NextResponse.json({ success: false, error: BLOCKED_TEXT_MESSAGE }, { status: 400 });
  // The board shows who is asking, so a profile comes first.
  if (!(await prisma.personalProfile.findUnique({ where: { userId: auth.userId }, select: { id: true } }))) {
    return NextResponse.json({ success: false, error: 'Create your profile first' }, { status: 400 });
  }
  if ((await prisma.helpRequest.count({ where: { userId: auth.userId, open: true } })) >= 5) {
    return NextResponse.json({ success: false, error: 'Close one of your open requests first' }, { status: 400 });
  }
  const { kind, emirate, text } = parsed.data;
  const created = await prisma.helpRequest.create({ data: { userId: auth.userId, kind, emirate: emirate || null, text }, select: { id: true } });
  return NextResponse.json({ success: true, data: created }, { status: 201 });
}
