import { createHash, randomBytes } from 'crypto';
import redis from '@/lib/redis';

// Owner sign-in link: a one-time token (32 random bytes) that signs in an existing active ADMIN without a password.
// Only the SHA-256 of the token is stored, for 600 seconds, and it is consumed on first use.
export const OWNER_LINK_TTL_SECONDS = 600;
const ATTEMPTS_PER_WINDOW = 30;
const ATTEMPT_WINDOW_SECONDS = 600;

export function newOwnerToken(): string {
  return randomBytes(32).toString('hex');
}

export function hashOwnerToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export function ownerKey(hash: string): string {
  return `owner-link:${hash}`;
}

function isWellFormed(token: string): boolean {
  return /^[0-9a-f]{64}$/.test(token);
}

// Returns the admin user id for a valid, unused token, and removes the token in the same step.
export async function consumeOwnerToken(token: string): Promise<string | null> {
  if (!isWellFormed(token)) return null;
  const key = ownerKey(hashOwnerToken(token));
  const result = await redis.multi().get(key).del(key).exec();
  const value = result?.[0]?.[1];
  return typeof value === 'string' ? value : null;
}

// Counts sign-in attempts across all visitors. Returns false once the window limit is reached.
export async function ownerAttemptAllowed(): Promise<boolean> {
  const window = Math.floor(Date.now() / (ATTEMPT_WINDOW_SECONDS * 1000));
  const key = `owner-link-attempts:${window}`;
  const count = await redis.incr(key).catch(() => 0);
  if (count === 1) await redis.expire(key, ATTEMPT_WINDOW_SECONDS).catch(() => undefined);
  return count <= ATTEMPTS_PER_WINDOW;
}
