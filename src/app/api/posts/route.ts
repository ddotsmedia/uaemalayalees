import { visiblePostWhere } from '@/lib/post-access';
import { getViewerId } from '@/lib/session';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { rateLimitRequest } from '@/lib/rate-limit';
import { requireUser } from '@/lib/api-auth';
import { accountAllows } from '@/lib/account-limits';
import { featureOn } from '@/lib/admin';
import { logServerError } from '@/lib/error-log';

const MAX_POST_LENGTH = 500;

export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const limited = await rateLimitRequest(request, 'posts:create', 20, 3600);
    if (limited) return limited;
    if (!(await accountAllows(auth.userId, 'posts:create', 5, 50))) {
      return NextResponse.json({ success: false, error: 'You have reached today’s post limit' }, { status: 429 });
    }
    const { content, media } = body;

    if (typeof content !== 'string' || !content.trim()) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields' },
        { status: 400 }
      );
    }

    if (content.length > MAX_POST_LENGTH) {
      return NextResponse.json(
        { success: false, error: `Post must be ${MAX_POST_LENGTH} characters or less` },
        { status: 400 }
      );
    }

    // Validate media (max 3 images)
    if (media && Array.isArray(media) && media.length > 3) {
      return NextResponse.json(
        { success: false, error: 'Maximum 3 images per post' },
        { status: 400 }
      );
    }

    if (body.poll && !(await featureOn('polls'))) return NextResponse.json({ success: false, error: 'Polls are paused right now' }, { status: 503 });
    const groupId = typeof body.groupId === 'string' ? body.groupId : null;
    if (groupId) {
      if (!(await featureOn('groupPosts'))) return NextResponse.json({ success: false, error: 'Group posts are paused right now' }, { status: 503 });
      const member = await prisma.membership.findUnique({ where: { groupId_userId: { groupId, userId: auth.userId } }, select: { status: true } });
      if (!member || member.status !== 'ACTIVE') return NextResponse.json({ success: false, error: 'Only active members can post in this group' }, { status: 403 });
    }
    // Optional poll: 2 to 4 options, closes in 1 to 7 days
    const poll = body.poll && typeof body.poll === 'object' ? body.poll as { options?: unknown; days?: unknown } : null;
    let pollOptions: string[] = [];
    let pollDays = 3;
    if (poll) {
      pollOptions = Array.isArray(poll.options) ? poll.options.map(o => (typeof o === 'string' ? o.trim() : '')).filter(Boolean) : [];
      pollDays = typeof poll.days === 'number' ? Math.min(7, Math.max(1, Math.round(poll.days))) : 3;
      if (pollOptions.length < 2 || pollOptions.length > 4 || pollOptions.some(o => o.length > 80)) {
        return NextResponse.json({ success: false, error: 'A poll needs 2 to 4 options of up to 80 characters' }, { status: 400 });
      }
    }

    // Blocked words: REJECT refuses the post; HOLD sends it to the review queue instead of publishing it.
    const blocked = await prisma.blockedTerm.findMany({ select: { term: true, action: true }, take: 500 });
    const lowered = content.toLowerCase();
    const hit = blocked.find(b => lowered.includes(b.term));
    if (hit?.action === 'REJECT') return NextResponse.json({ success: false, error: 'This post contains a word that is not allowed' }, { status: 400 });
    const held = !!hit;

    const post = await prisma.post.create({
      data: {
        authorId: auth.userId,
        content,
        media: media || null,
        held,
        ...(groupId ? { groupId } : {}),
        ...(pollOptions.length ? { poll: { create: { closesAt: new Date(Date.now() + pollDays * 86400000), options: { create: pollOptions.map((text, i) => ({ text, position: i })) } } } } : {}),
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
      },
    });

    // Hashtags become topic tags; @username mentions notify the member
    const tags = [...new Set([...content.matchAll(/#([\p{L}\p{M}\p{N}_]{2,40})/gu)].map(m => m[1].toLowerCase()))];
    if (tags.length) await prisma.postTag.createMany({ data: tags.map(tag => ({ postId: post.id, tag })), skipDuplicates: true });
    const mentionNames = [...new Set([...content.matchAll(/@([A-Za-z0-9_.]{3,30})/g)].map(m => m[1]))].slice(0, 10);
    if (mentionNames.length) {
      const people = await prisma.personalProfile.findMany({ where: { username: { in: mentionNames.flatMap(n => [n, '@' + n]) } }, select: { userId: true } });
      for (const p of people) {
        if (p.userId !== auth.userId) {
          await prisma.notification.create({ data: { recipientId: p.userId, actorId: auth.userId, type: 'mention', postId: post.id } }).catch(() => undefined);
        }
      }
    }

    return NextResponse.json(
      { success: true, data: post },
      { status: 201 }
    );
  } catch (error) {
    logServerError('Post creation error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const authorId = searchParams.get('authorId');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = Math.min(parseInt(searchParams.get('limit') || '20'), 50);
    const skip = (page - 1) * limit;

    if (!authorId) {
      return NextResponse.json(
        { success: false, error: 'Missing authorId' },
        { status: 400 }
      );
    }

    const visible = { authorId, ...(await visiblePostWhere(await getViewerId())) };
    const [posts, total] = await Promise.all([
      prisma.post.findMany({
        where: visible,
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
          comments: { select: { id: true } },
          reactions: { select: { id: true } },
          _count: { select: { views: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.post.count({ where: visible }),
    ]);

    return NextResponse.json({
      success: true,
      data: posts,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    logServerError('Fetch posts error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
