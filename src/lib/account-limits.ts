import { prisma } from '@/lib/db';
import { checkRateLimit } from '@/lib/redis';

export const NEW_ACCOUNT_DAYS = 7;

// Per-account daily limit. Accounts younger than 7 days get the lower limit.
// Returns true when the action is allowed. If Redis is unreachable, the action is allowed and the error is logged.
export async function accountAllows(
  userId: string,
  scope: string,
  newAccountLimit: number,
  normalLimit: number,
  windowSeconds = 86400
): Promise<boolean> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { createdAt: true } });
  const isNew = !!user && Date.now() - user.createdAt.getTime() < NEW_ACCOUNT_DAYS * 86400000;
  try {
    return await checkRateLimit(`rlu:${scope}:${userId}`, isNew ? newAccountLimit : normalLimit, windowSeconds);
  } catch (error) {
    console.error('Account limit check failed:', error);
    return true;
  }
}
