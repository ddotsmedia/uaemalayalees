import { timingSafeEqual } from 'node:crypto';
import { checkRateLimit, delete_key, get, setWithExpiry } from '@/lib/redis';
import { generateCode, hashCode } from '@/lib/signin-code';

export { normalizeEmail } from '@/lib/signin-code';

export const EMAIL_CODE_TTL_SECONDS = 10 * 60;
// codes per email per 15 minutes (default 3; e2e raises it with SIGNIN_SEND_LIMIT)
const SEND_LIMIT = Number(process.env.SIGNIN_SEND_LIMIT) || 3;
const SEND_WINDOW = 15 * 60;
// Attempts per email per 15 minutes (default 5; e2e raises it with SIGNIN_ATTEMPT_LIMIT)
const VERIFY_LIMIT = Number(process.env.SIGNIN_ATTEMPT_LIMIT) || 5;
const VERIFY_WINDOW = 15 * 60;

function secretPepper(): string {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error('NEXTAUTH_SECRET is not set');
  return secret;
}

// Returns the code to email, or null when the per-email send limit is reached.
export async function issueEmailCode(email: string): Promise<string | null> {
  const allowed = await checkRateLimit(`signin-send:${email}`, SEND_LIMIT, SEND_WINDOW);
  if (!allowed) return null;
  const code = generateCode();
  await setWithExpiry(`signin:${email}`, hashCode(secretPepper(), email, code), EMAIL_CODE_TTL_SECONDS);
  return code;
}

// Single-use: a correct code is deleted on success.
export async function verifyEmailCode(email: string, code: string): Promise<boolean> {
  const allowed = await checkRateLimit(`signin-attempt:${email}`, VERIFY_LIMIT, VERIFY_WINDOW);
  if (!allowed) return false;
  const stored = await get(`signin:${email}`);
  if (!stored) return false;
  const given = Buffer.from(hashCode(secretPepper(), email, code.trim()));
  const expected = Buffer.from(stored);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return false;
  await delete_key(`signin:${email}`);
  return true;
}
