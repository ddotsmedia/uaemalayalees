import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { isAdminUser } from '@/lib/api-auth';

// A held post is visible to its author only; a post in an approval-only group to its members only.
// Admins see everything so they can moderate.
export async function visiblePostWhere(viewerId: string | null) {
  if (viewerId && (await isAdminUser(viewerId))) return { deletedAt: null };
  return {
    deletedAt: null,
    AND: [
      { OR: [{ held: false }, ...(viewerId ? [{ authorId: viewerId }] : [])] },
      {
        OR: [
          { groupId: null },
          { group: { is: { joinApproval: false } } },
          ...(viewerId ? [{ authorId: viewerId }, { group: { is: { memberships: { some: { userId: viewerId, status: 'ACTIVE' as const } } } } }] : []),
        ],
      },
    ],
  };
}

export async function canSeePost(postId: string): Promise<boolean> {
  const where = await visiblePostWhere(await getViewerId());
  return !!(await prisma.post.findFirst({ where: { id: postId, ...where }, select: { id: true } }));
}
