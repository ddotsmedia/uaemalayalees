import redis from '@/lib/redis';

// AI writing help. Off unless ANTHROPIC_API_KEY is set. Only the text the member typed is sent.
export const AI_DAILY_LIMIT = 20;
export const AI_MODEL = 'claude-haiku-5-5';

export function aiEnabled(): boolean {
  return !!process.env.ANTHROPIC_API_KEY;
}

export type AiKind = 'profile' | 'translate' | 'intro';

const SYSTEM: Record<AiKind, string> = {
  profile: 'Rewrite the member\'s profile text as a short, warm, professional summary (under 120 words). Keep facts exactly as given. Do not invent employers, dates or skills.',
  translate: 'Translate the text between Malayalam and English, whichever it is not already in. Keep names and numbers unchanged. Return only the translation.',
  intro: 'Draft a short, polite request (under 90 words) asking a mutual connection to introduce the member to someone. Keep facts exactly as given.',
};

// Counts requests per member per day. Returns false once the daily limit is reached.
export async function withinDailyLimit(userId: string, now = new Date()): Promise<boolean> {
  const key = `ai:${userId}:${now.toISOString().slice(0, 10)}`;
  const count = await redis.incr(key).catch(() => 0);
  if (count === 1) await redis.expire(key, 86400).catch(() => undefined);
  return count <= AI_DAILY_LIMIT;
}

export async function draft(kind: AiKind, text: string): Promise<string> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error('AI is not enabled');
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: AI_MODEL, max_tokens: 400, system: SYSTEM[kind], messages: [{ role: 'user', content: text }] }),
  });
  if (!res.ok) throw new Error(`AI request failed (${res.status})`);
  const data = await res.json() as { content?: Array<{ type: string; text?: string }> };
  return (data.content ?? []).filter(c => c.type === 'text').map(c => c.text ?? '').join('').trim();
}
