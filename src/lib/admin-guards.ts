import { prisma } from '@/lib/db';

// The last active admin cannot be demoted, suspended or deleted. Returns true when the change would leave no admin.
export async function wouldRemoveLastAdmin(targetUserId: string): Promise<boolean> {
  const target = await prisma.user.findUnique({ where: { id: targetUserId }, select: { role: true, active: true } });
  if (!target || target.role !== 'ADMIN' || !target.active) return false;
  const activeAdmins = await prisma.user.count({ where: { role: 'ADMIN', active: true } });
  return activeAdmins <= 1;
}
