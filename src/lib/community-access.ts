import { prisma } from '@/lib/db';
import { isAdminUser } from '@/lib/api-auth';

// Group admins (and site admins) can edit or delete a group.
export async function canManageGroup(userId: string, groupId: string): Promise<boolean> {
  if (await isAdminUser(userId)) return true;
  const membership = await prisma.membership.findUnique({
    where: { groupId_userId: { groupId, userId } },
    select: { role: true },
  });
  return membership?.role === 'ADMIN';
}

// The organiser, a group admin for the event's group, or a site admin can edit or delete an event.
export async function canManageEvent(userId: string, eventId: string): Promise<boolean> {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { organizerId: true, groupId: true },
  });
  if (!event) return false;
  if (event.organizerId === userId) return true;
  if (event.groupId && (await canManageGroup(userId, event.groupId))) return true;
  return isAdminUser(userId);
}
