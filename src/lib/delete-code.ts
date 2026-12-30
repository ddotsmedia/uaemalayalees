import { timingSafeEqual } from 'node:crypto';
import { checkRateLimit, delete_key, get, setWithExpiry } from '@/lib/redis';
import { generateCode, hashCode } from '@/lib/signin-code';

// Account deletion uses its own 6-digit code, emailed to the account, valid for 10 minutes, single use.
const TTL = 10 * 60;

function pepper(): string {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error('NEXTAUTH_SECRET is not set');
  return secret;
}

export async function issueDeleteCode(userId: string, email: string): Promise<string | null> {
  const allowed = await checkRateLimit(`delete-send:${userId}`, 3, 15 * 60);
  if (!allowed) return null;
  const code = generateCode();
  await setWithExpiry(`delcode:${userId}`, hashCode(pepper(), `delete:${email}`, code), TTL);
  return code;
}

export async function checkDeleteCode(userId: string, email: string, code: string): Promise<boolean> {
  const allowed = await checkRateLimit(`delete-attempt:${userId}`, 5, 15 * 60);
  if (!allowed) return false;
  const stored = await get(`delcode:${userId}`);
  if (!stored) return false;
  const given = Buffer.from(hashCode(pepper(), `delete:${email}`, code.trim()));
  const expected = Buffer.from(stored);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return false;
  await delete_key(`delcode:${userId}`);
  return true;
}
