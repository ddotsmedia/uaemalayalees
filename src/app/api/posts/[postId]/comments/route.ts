import { canSeePost } from '@/lib/post-access';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { rateLimitRequest } from '@/lib/rate-limit';
import { forbidden, requireUser } from '@/lib/api-auth';
import { isBlockedEitherWay } from '@/lib/blocks';
import { accountAllows } from '@/lib/account-limits';
import { logServerError } from '@/lib/error-log';
import { blockedWordAction, BLOCKED_TEXT_MESSAGE } from '@/lib/blocked';

const MAX_COMMENT_LENGTH = 300;

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ postId: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const { postId } = await params;
    if (!(await canSeePost(postId))) return NextResponse.json({ success: false, error: 'Post not found' }, { status: 404 });
    const body = await request.json();
    const limited = await rateLimitRequest(request, 'comments:create', 60, 3600);
    if (limited) return limited;
    const { content, parentCommentId } = body;

    if (typeof content !== 'string' || !content.trim()) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields' },
        { status: 400 }
      );
    }

    if (content.length > MAX_COMMENT_LENGTH) {
      return NextResponse.json(
        { success: false, error: `Comment must be ${MAX_COMMENT_LENGTH} characters or less` },
        { status: 400 }
      );
    }

    if (!(await accountAllows(auth.userId, 'comments:create', 20, 500))) {
      return NextResponse.json({ success: false, error: 'You have reached today’s comment limit' }, { status: 429 });
    }

    // Verify post exists
    const post = await prisma.post.findUnique({
      where: { id: postId, deletedAt: null },
    });
    if (post && (await isBlockedEitherWay(auth.userId, post.authorId))) {
      return forbidden('You cannot comment on this post');
    }

    if (!post) {
      return NextResponse.json(
        { success: false, error: 'Post not found' },
        { status: 404 }
      );
    }

    // If replying to a comment, verify parent comment exists
    if (parentCommentId) {
      const parentComment = await prisma.comment.findUnique({
        where: { id: parentCommentId, deletedAt: null },
      });

      if (!parentComment) {
        return NextResponse.json(
          { success: false, error: 'Parent comment not found' },
          { status: 404 }
        );
      }
    }

    const blockedAction = await blockedWordAction(content ?? '');

    if (blockedAction) return NextResponse.json({ success: false, error: BLOCKED_TEXT_MESSAGE }, { status: 400 });

    const comment = await prisma.comment.create({
      data: {
        postId,
        authorId: auth.userId,
        content,
        parentCommentId: parentCommentId || null,
      },
      include: {
        author: {
          select: {
            id: true,
            personalProfile: {
              select: {
                username: true,
                name: true,
                photoUrl: true,
                verified: true,
              },
            },
          },
        },
        replies: { select: { id: true } },
      },
    });

    return NextResponse.json(
      { success: true, data: comment },
      { status: 201 }
    );
  } catch (error) {
    logServerError('Comment creation error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ postId: string }> }
) {
  try {
    const { postId } = await params;
    if (!(await canSeePost(postId))) return NextResponse.json({ success: false, error: 'Post not found' }, { status: 404 });
    const searchParams = request.nextUrl.searchParams;
    const page = parseInt(searchParams.get('page') || '1');
    const limit = Math.min(parseInt(searchParams.get('limit') || '20'), 50);
    const skip = (page - 1) * limit;

    const [comments, total] = await Promise.all([
      prisma.comment.findMany({
        where: {
          postId,
          deletedAt: null,
          parentCommentId: null, // Only top-level comments
        },
        include: {
          author: {
            select: {
              id: true,
              personalProfile: {
                select: {
                  username: true,
                  name: true,
                  photoUrl: true,
                  verified: true,
                },
              },
            },
          },
          replies: {
            where: { deletedAt: null },
            include: {
              author: {
                select: {
                  id: true,
                  personalProfile: {
                    select: {
                      username: true,
                      name: true,
                      photoUrl: true,
                      verified: true,
                    },
                  },
                },
              },
            },
          },
          reactions: { select: { id: true, type: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.comment.count({
        where: { postId, deletedAt: null, parentCommentId: null },
      }),
    ]);

    return NextResponse.json({
      success: true,
      data: comments,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    logServerError('Fetch comments error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
