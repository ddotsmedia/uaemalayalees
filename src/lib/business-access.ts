import { prisma } from '@/lib/db';

// A business can be managed by its owner or by a listed team member.
export async function canManageBusiness(userId: string, businessId: string): Promise<boolean> {
  const business = await prisma.businessPage.findUnique({
    where: { id: businessId },
    select: { ownerId: true },
  });
  if (!business) return false;
  if (business.ownerId === userId) return true;
  const member = await prisma.businessTeamMember.findFirst({
    where: { businessId, userId },
    select: { id: true },
  });
  return !!member;
}
