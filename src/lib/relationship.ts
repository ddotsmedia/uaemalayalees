import { prisma } from '@/lib/db';
import type { Relationship } from '@/lib/visibility';

// How the viewer relates to the profile owner. Computed on the server for every request.
export async function relationshipFor(viewerId: string | null, ownerUserId: string): Promise<Relationship> {
  if (!viewerId) return 'guest';
  if (viewerId === ownerUserId) return 'self';
  const accepted = await prisma.connection.findFirst({
    where: {
      status: 'ACCEPTED',
      OR: [
        { initiatorId: viewerId, receiverId: ownerUserId },
        { initiatorId: ownerUserId, receiverId: viewerId },
      ],
    },
    select: { id: true },
  });
  return accepted ? 'connection' : 'member';
}
