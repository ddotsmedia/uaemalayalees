import { cookies } from 'next/headers';
import { prisma } from '@/lib/db';

export const JOIN_COOKIE = 'uam_join';
export const isGroupSlug = (s: string) => /^[a-z0-9-]{1,100}$/.test(s);

// Adds the member to the group (pending if the group approves joins). Safe to repeat.
export async function joinGroup(userId: string, group: { id: string; joinApproval: boolean }): Promise<void> {
  await prisma.membership.upsert({
    where: { groupId_userId: { groupId: group.id, userId } },
    create: { groupId: group.id, userId, role: 'MEMBER', status: group.joinApproval ? 'PENDING' : 'ACTIVE' },
    update: {},
  });
}

// Called when a member who came through a group link creates their profile.
export async function joinGroupFromCookie(userId: string): Promise<void> {
  const store = await cookies();
  const slug = store.get(JOIN_COOKIE)?.value;
  if (!slug || !isGroupSlug(slug)) return;
  try {
    const group = await prisma.group.findUnique({ where: { slug }, select: { id: true, joinApproval: true } });
    if (group) await joinGroup(userId, group);
    store.delete(JOIN_COOKIE);
  } catch {
    // Joining can be retried from the link; it must not fail profile creation.
  }
}
