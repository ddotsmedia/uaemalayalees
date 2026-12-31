import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/api-auth';
import { AI_DAILY_LIMIT, aiEnabled, draft, withinDailyLimit } from '@/lib/ai';
import { logServerError } from '@/lib/error-log';

const schema = z.object({
  kind: z.enum(['profile', 'translate', 'intro']),
  text: z.string().trim().min(10, 'Write at least 10 characters').max(1000, 'Up to 1000 characters'),
});

// Hidden (404) unless the AI key is configured. Members only; daily limit per member.
export async function POST(request: NextRequest) {
  if (!aiEnabled()) return NextResponse.json({ success: false, error: 'Not available' }, { status: 404 });
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  if (!(await withinDailyLimit(auth.userId))) {
    return NextResponse.json({ success: false, error: `You have reached today's limit of ${AI_DAILY_LIMIT} requests` }, { status: 429 });
  }
  try {
    const text = await draft(parsed.data.kind, parsed.data.text, auth.userId);
    return NextResponse.json({ success: true, data: { text } });
  } catch (error) {
    logServerError('AI assist error:', error);
    return NextResponse.json({ success: false, error: 'The writing helper is unavailable right now' }, { status: 503 });
  }
}
