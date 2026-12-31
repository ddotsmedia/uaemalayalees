import { prisma } from '@/lib/db';

// Lifts suspensions whose end time has passed, so a timed suspension ends on its own at the next sign-in or request.
export async function liftExpiredSuspensions(userId: string, now = new Date()): Promise<void> {
  const expired = await prisma.userSanction.findFirst({
    where: { userId, kind: 'SUSPEND', revokedAt: null, endsAt: { lte: now } },
    select: { id: true },
  });
  if (!expired) return;
  await prisma.$transaction([
    prisma.userSanction.updateMany({ where: { userId, kind: 'SUSPEND', revokedAt: null, endsAt: { lte: now } }, data: { revokedAt: now } }),
    prisma.user.update({ where: { id: userId }, data: { active: true } }),
  ]);
}
