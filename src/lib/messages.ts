export const MESSAGE_MAX = 2000;
export const MESSAGE_RATE = { limit: 60, windowSeconds: 3600 } as const;
export const THREAD_LIMIT = 100;

// The pair is stored in a fixed order so one conversation exists per two people.
export function pairIds(a: string, b: string): { userAId: string; userBId: string } {
  return a < b ? { userAId: a, userBId: b } : { userAId: b, userBId: a };
}

export function otherParticipant(conv: { userAId: string; userBId: string }, me: string): string {
  return conv.userAId === me ? conv.userBId : conv.userAId;
}

export function isParticipant(conv: { userAId: string; userBId: string }, me: string): boolean {
  return conv.userAId === me || conv.userBId === me;
}

export function validateBody(raw: unknown): { ok: true; body: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') return { ok: false, error: 'Message is required' };
  const body = raw.trim();
  if (body.length === 0) return { ok: false, error: 'Message is required' };
  if (body.length > MESSAGE_MAX) return { ok: false, error: `Messages are limited to ${MESSAGE_MAX} characters` };
  return { ok: true, body };
}
