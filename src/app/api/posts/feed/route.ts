import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { connectionIds } from '@/lib/network';
import { logServerError } from '@/lib/error-log';

// Feed of posts from me, people I follow and my connections.
// sort=ranked (default): connections first, then recency and engagement. sort=latest: newest first.
const CANDIDATES = 200;

export async function GET(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const searchParams = request.nextUrl.searchParams;
    const userId = auth.userId;
    const sort = searchParams.get('sort') === 'latest' ? 'latest' : 'ranked';
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
    const limit = Math.min(parseInt(searchParams.get('limit') || '20'), 50);

    const [following, connected] = await Promise.all([
      prisma.follow.findMany({ where: { followerId: userId }, select: { targetPersonalProfileId: true } }),
      connectionIds(userId),
    ]);
    const followedUserIds = following.map(f => f.targetPersonalProfileId).filter(Boolean) as string[];
    const connectedSet = new Set(connected);
    const allUserIds = [...new Set([userId, ...followedUserIds, ...connected])];

    const candidates = await prisma.post.findMany({
      where: { authorId: { in: allUserIds }, deletedAt: null, groupId: null, held: false },
      include: {
        author: { select: { id: true, personalProfile: { select: { username: true, name: true, photoUrl: true, verified: true } } } },
        comments: { where: { deletedAt: null }, select: { id: true } },
        reactions: { select: { id: true, type: true, authorId: true } },
        views: { select: { id: true } },
        poll: {
          select: {
            id: true, closesAt: true,
            options: { orderBy: { position: 'asc' }, select: { id: true, text: true, _count: { select: { votes: true } } } },
            votes: { where: { userId }, select: { optionId: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: CANDIDATES,
    });

    const now = Date.now();
    const scored = candidates.map(post => {
      const ageHours = (now - post.createdAt.getTime()) / 3600000;
      const engagement = post.reactions.length + post.comments.length * 2 + post.views.length * 0.1;
      const score = (connectedSet.has(post.authorId) ? 3 : 0) + 2 / (1 + ageHours / 24) + Math.min(engagement, 10) * 0.3;
      return { post, score };
    });
    if (sort === 'ranked') scored.sort((a, b) => b.score - a.score);

    const total = scored.length;
    const pageItems = scored.slice((page - 1) * limit, page * limit).map(({ post }) => ({
      ...post,
      commentCount: post.comments.length,
      reactionCount: post.reactions.length,
      reactionsByType: post.reactions.reduce((acc: Record<string, number>, r) => ({ ...acc, [r.type]: (acc[r.type] || 0) + 1 }), {}),
      userReaction: post.reactions.find(r => r.authorId === userId)?.type || null,
      viewCount: post.views.length,
      connectionPost: connectedSet.has(post.authorId),
    }));

    return NextResponse.json({
      success: true,
      data: pageItems,
      sort,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    logServerError('Feed fetch error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
