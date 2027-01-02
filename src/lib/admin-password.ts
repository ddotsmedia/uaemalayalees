import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { prisma } from '@/lib/db';
import { checkRateLimit } from '@/lib/redis';

export const USERNAME = /^[a-z0-9._-]{4,30}$/;
export const MIN_PASSWORD = 12;

const derive = (password: string, salt: Buffer) => new Promise<Buffer>((resolve, reject) => scrypt(password, salt, 64, (err, key) => (err ? reject(err) : resolve(key))));

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString('base64')}:${(await derive(password, salt)).toString('base64')}`;
}

export async function passwordMatches(password: string, stored: string): Promise<boolean> {
  const [salt, key] = stored.split(':');
  if (!salt || !key) return false;
  const expected = Buffer.from(key, 'base64');
  const actual = await derive(password, Buffer.from(salt, 'base64'));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

// The user's id when the username and password belong to an active admin or moderator, otherwise null.
export async function checkAdminPassword(rawName: unknown, password: unknown, forwardedFor: string): Promise<string | null> {
  const username = typeof rawName === 'string' ? rawName.trim().toLowerCase() : '';
  if (!USERNAME.test(username) || typeof password !== 'string' || password.length > 200) return null;
  // Limits slow down guessing. Only the last forwarded address is added by our own proxy.
  const ip = forwardedFor.split(',').pop()?.trim() || 'unknown';
  if (!(await checkRateLimit(`rl:adm-ip:${ip}`, 30, 3600)) || !(await checkRateLimit(`rl:adm-user:${username}`, 8, 900))) return null;
  const row = await prisma.adminCredential.findUnique({ where: { username }, select: { passwordHash: true, userId: true, user: { select: { role: true, active: true } } } });
  if (!row || !row.user.active || (row.user.role !== 'ADMIN' && row.user.role !== 'MODERATOR')) return null;
  return (await passwordMatches(password, row.passwordHash)) ? row.userId : null;
}
