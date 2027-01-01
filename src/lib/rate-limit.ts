import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit } from '@/lib/redis';

export function clientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  // Only the last entry is added by our own proxy; the caller can write anything before it.
  return forwarded?.split(',').pop()?.trim() || 'unknown';
}

// Returns a 429 response when the caller is over the limit, otherwise null.
// Keyed by client IP and scope. If Redis is unreachable, the request is allowed and the error is logged.
export async function rateLimitRequest(
  request: NextRequest,
  scope: string,
  limit: number,
  windowSeconds: number
): Promise<NextResponse | null> {
  try {
    const allowed = await checkRateLimit(`rl:${scope}:${clientIp(request)}`, limit, windowSeconds);
    if (allowed) return null;
  } catch (error) {
    console.error('Rate limit check failed:', error);
    return null;
  }
  return NextResponse.json(
    { success: false, error: 'Too many requests. Please try again later.' },
    { status: 429 }
  );
}
