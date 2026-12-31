import redis from '@/lib/redis';

// Recent server errors for the admin system page. Personal data is masked before anything is stored.
const KEY = 'app:errors';
const MAX = 200;

export function maskPersonal(text: string): string {
  return text
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]')
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '[id]')
    .replace(/\+?\d[\d\s-]{7,}\d/g, '[number]')
    .replace(/\b[a-z0-9]{24,30}\b/g, '[id]')
    .slice(0, 400);
}

// Logs the error to the server console as before, and keeps a masked copy for the admin system page.
export function logServerError(label: string, err: unknown): void {
  console.error(label, err);
  const detail = err instanceof Error ? err.message : String(err);
  const entry = JSON.stringify({ at: new Date().toISOString(), msg: maskPersonal(`${label}: ${detail}`) });
  redis.lpush(KEY, entry).then(() => redis.ltrim(KEY, 0, MAX - 1)).catch(() => undefined);
}

export async function recentErrors(limit = 30): Promise<Array<{ at: string; msg: string }>> {
  const rows = await redis.lrange(KEY, 0, limit - 1).catch(() => [] as string[]);
  return rows.flatMap(r => {
    try { const v = JSON.parse(r) as { at: string; msg: string }; return [{ at: v.at, msg: v.msg }]; } catch { return []; }
  });
}
