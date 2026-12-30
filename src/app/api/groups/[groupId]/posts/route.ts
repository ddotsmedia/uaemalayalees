import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireUser, forbidden } from '@/lib/api-auth';

// Posts in a group. Only active members can read them. New group posts are created through /api/posts with a groupId.
export async function GET(_request: NextRequest, { params }: { params: Promise<{ groupId: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const { groupId } = await params;
  const member = await prisma.membership.findUnique({ where: { groupId_userId: { groupId, userId: auth.userId } }, select: { status: true } });
  if (!member || member.status !== 'ACTIVE') return forbidden('Only active members can see group posts');
  const posts = await prisma.post.findMany({
    where: { groupId, deletedAt: null },
    orderBy: { createdAt: 'desc' },
    take: 50,
    select: { id: true, content: true, createdAt: true, author: { select: { personalProfile: { select: { name: true, username: true } } } } },
  });
  return NextResponse.json({ success: true, data: posts });
}
