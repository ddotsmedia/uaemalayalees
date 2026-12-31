import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/api-auth';
import { AI_DAILY_LIMIT, AiCapReachedError, aiEnabled, callClaude, COACH_SYSTEM, withinDailyLimit } from '@/lib/ai';
import { logServerError } from '@/lib/error-log';

const schema = z.object({
  mode: z.enum(['coach', 'interview']),
  text: z.string().trim().min(10, 'Write at least 10 characters').max(1000, 'Up to 1000 characters'),
  consent: z.literal(true, { message: 'Please confirm the AI notice first' }),
});

// Hidden (404) without the AI key. Members only; daily limit per member; monthly cap enforced in callClaude.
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
    const text = await callClaude({ feature: `coach-${parsed.data.mode}`, userId: auth.userId, system: COACH_SYSTEM[parsed.data.mode], userText: parsed.data.text, maxTokens: 400 });
    return NextResponse.json({ success: true, data: { text } });
  } catch (error) {
    if (error instanceof AiCapReachedError) {
      return NextResponse.json({ success: false, error: 'This feature is paused for the month' }, { status: 503 });
    }
    logServerError('AI coach error:', error);
    return NextResponse.json({ success: false, error: 'The coach is unavailable right now' }, { status: 503 });
  }
}
