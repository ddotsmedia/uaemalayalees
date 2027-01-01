import { canSeePost } from '@/lib/post-access';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { logServerError } from '@/lib/error-log';

const VALID_REACTION_TYPES = ['like', 'heart', 'laugh', 'thinking', 'clapping', 'fire', 'rocket'];

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ postId: string; commentId: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const { postId, commentId } = await params;
    if (!(await canSeePost(postId))) return NextResponse.json({ success: false, error: 'Post not found' }, { status: 404 });
    const body = await request.json();
    const { type } = body;

    if (!type) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields' },
        { status: 400 }
      );
    }

    if (!VALID_REACTION_TYPES.includes(type)) {
      return NextResponse.json(
        { success: false, error: `Invalid reaction type` },
        { status: 400 }
      );
    }

    // Verify comment exists
    const comment = await prisma.comment.findUnique({
      where: { id: commentId, postId, deletedAt: null },
    });

    if (!comment) {
      return NextResponse.json(
        { success: false, error: 'Comment not found' },
        { status: 404 }
      );
    }

    // Check existing reaction
    const existing = await prisma.reaction.findFirst({
      where: { commentId, authorId: auth.userId },
    });

    if (existing) {
      if (existing.type === type) {
        await prisma.reaction.delete({ where: { id: existing.id } });
        return NextResponse.json({
          success: true,
          message: 'Reaction removed',
        });
      } else {
        const updated = await prisma.reaction.update({
          where: { id: existing.id },
          data: { type },
        });
        return NextResponse.json({
          success: true,
          data: updated,
          message: 'Reaction updated',
        });
      }
    }

    const reaction = await prisma.reaction.create({
      data: {
        commentId,
        authorId: auth.userId,
        type,
      },
    });

    return NextResponse.json(
      { success: true, data: reaction },
      { status: 201 }
    );
  } catch (error) {
    logServerError('Comment reaction error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ postId: string; commentId: string }> }
) {
  try {
    const { postId, commentId } = await params;
    if (!(await canSeePost(postId))) return NextResponse.json({ success: false, error: 'Post not found' }, { status: 404 });

    const reactions = await prisma.reaction.findMany({
      where: { commentId, comment: { postId } },
      include: {
        author: {
          select: {
            personalProfile: {
              select: { username: true, name: true, photoUrl: true },
            },
          },
        },
      },
    });

    const grouped = reactions.reduce(
      (acc: Record<string, any>, reaction) => {
        if (!acc[reaction.type]) {
          acc[reaction.type] = { count: 0, reactors: [] };
        }
        acc[reaction.type].count++;
        acc[reaction.type].reactors.push({
          id: reaction.authorId,
          profile: reaction.author.personalProfile,
        });
        return acc;
      },
      {}
    );

    return NextResponse.json({
      success: true,
      data: {
        summary: Object.entries(grouped).map(([type, data]) => ({
          type,
          count: (data as any).count,
          reactors: (data as any).reactors.slice(0, 5),
        })),
        total: reactions.length,
      },
    });
  } catch (error) {
    logServerError('Fetch comment reactions error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
