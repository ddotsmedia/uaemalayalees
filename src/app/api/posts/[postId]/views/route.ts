import { canSeePost } from '@/lib/post-access';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { forbidden, requireUser } from '@/lib/api-auth';
import { getViewerId } from '@/lib/session';
import { logServerError } from '@/lib/error-log';

// Anyone may count a view. The viewer is taken from the session only; anonymous views have no viewer.
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ postId: string }> }
) {
  try {
    const { postId } = await params;
    if (!(await canSeePost(postId))) return NextResponse.json({ success: false, error: 'Post not found' }, { status: 404 });
    const viewerId = await getViewerId();

    const post = await prisma.post.findUnique({
      where: { id: postId, deletedAt: null },
      select: { id: true },
    });
    if (!post) {
      return NextResponse.json({ success: false, error: 'Post not found' }, { status: 404 });
    }

    // Signed-in viewers count once per day
    if (viewerId) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const existingView = await prisma.postView.findFirst({
        where: { postId, viewerId, createdAt: { gte: today } },
        select: { id: true },
      });
      if (existingView) {
        return NextResponse.json({ success: true, message: 'Already counted today' });
      }
    }

    const view = await prisma.postView.create({
      data: { postId, viewerId },
    });
    return NextResponse.json({ success: true, data: { id: view.id } }, { status: 201 });
  } catch (error) {
    logServerError('View creation error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

// Who viewed a post is private: only the post's author may see it.
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ postId: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const { postId } = await params;
    const post = await prisma.post.findUnique({
      where: { id: postId },
      select: { authorId: true },
    });
    if (!post) {
      return NextResponse.json({ success: false, error: 'Post not found' }, { status: 404 });
    }
    if (post.authorId !== auth.userId) {
      return forbidden('Only the author can see who viewed this post');
    }

    const viewCount = await prisma.postView.count({ where: { postId } });
    const viewers = await prisma.postView.findMany({
      where: { postId, viewerId: { not: null } },
      select: {
        viewerId: true,
        viewer: {
          select: {
            personalProfile: {
              select: { username: true, name: true, photoUrl: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
      distinct: ['viewerId'],
    });

    return NextResponse.json({
      success: true,
      data: {
        viewCount,
        topViewers: viewers.map(v => ({
          userId: v.viewerId,
          profile: v.viewer?.personalProfile,
        })),
      },
    });
  } catch (error) {
    logServerError('Fetch views error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
