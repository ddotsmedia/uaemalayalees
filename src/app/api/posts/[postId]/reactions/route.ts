import { canSeePost } from '@/lib/post-access';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { notifyPostLike } from '@/lib/notifications';
import { rateLimitRequest } from '@/lib/rate-limit';
import { requireUser } from '@/lib/api-auth';
import { logServerError } from '@/lib/error-log';

const VALID_REACTION_TYPES = ['like', 'heart', 'laugh', 'thinking', 'clapping', 'fire', 'rocket'];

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
    const limited = await rateLimitRequest(request, 'reactions:create', 300, 3600);
    if (limited) return limited;
    const { type } = body;

    if (!type) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields' },
        { status: 400 }
      );
    }

    if (!VALID_REACTION_TYPES.includes(type)) {
      return NextResponse.json(
        { success: false, error: `Invalid reaction type. Valid types: ${VALID_REACTION_TYPES.join(', ')}` },
        { status: 400 }
      );
    }

    // Verify post exists
    const post = await prisma.post.findUnique({
      where: { id: postId, deletedAt: null },
    });

    if (!post) {
      return NextResponse.json(
        { success: false, error: 'Post not found' },
        { status: 404 }
      );
    }

    // Check if user already has a reaction on this post
    const existing = await prisma.reaction.findFirst({
      where: { postId, authorId: auth.userId },
    });

    if (existing) {
      // If same type, remove it (toggle); otherwise, replace it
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

    // Create new reaction
    const reaction = await prisma.reaction.create({
      data: {
        postId,
        authorId: auth.userId,
        type,
      },
    });

    // Trigger notification for post author
    if (type === 'like') {
      await notifyPostLike(postId, auth.userId);
    }

    return NextResponse.json(
      { success: true, data: reaction },
      { status: 201 }
    );
  } catch (error) {
    logServerError('Reaction creation error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ postId: string }> }
) {
  try {
    const { postId } = await params;
    if (!(await canSeePost(postId))) return NextResponse.json({ success: false, error: 'Post not found' }, { status: 404 });

    const reactions = await prisma.reaction.findMany({
      where: { postId },
      include: {
        author: {
          select: {
            personalProfile: {
              select: {
                username: true,
                name: true,
                photoUrl: true,
              },
            },
          },
        },
      },
    });

    // Group by type and include reactor info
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
          reactors: (data as any).reactors.slice(0, 5), // Show top 5
        })),
        total: reactions.length,
      },
    });
  } catch (error) {
    logServerError('Fetch reactions error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
