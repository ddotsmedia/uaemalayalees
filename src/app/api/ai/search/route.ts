import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/api-auth';
import { AI_DAILY_LIMIT, AiCapReachedError, aiEnabled, parseSearchFilters, searchFilters, withinDailyLimit } from '@/lib/ai';
import { logServerError } from '@/lib/error-log';

const schema = z.object({
  text: z.string().trim().min(3, 'Describe who you are looking for').max(200, 'Up to 200 characters'),
  consent: z.literal(true, { message: 'Please confirm the AI notice first' }),
});

// The model only picks filter values from fixed lists. The result feeds the normal member search, which still
// shows only approved, listed members.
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
    const raw = await searchFilters(parsed.data.text, auth.userId);
    return NextResponse.json({ success: true, data: { filters: parseSearchFilters(raw) } });
  } catch (error) {
    if (error instanceof AiCapReachedError) {
      return NextResponse.json({ success: false, error: 'This feature is paused for the month' }, { status: 503 });
    }
    logServerError('AI search error:', error);
    return NextResponse.json({ success: false, error: 'Search help is unavailable right now' }, { status: 503 });
  }
}
