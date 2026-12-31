import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { checkAndAutoSuspend } from '@/lib/moderation';
import { rateLimitRequest } from '@/lib/rate-limit';
import { requireModerator, requireUser } from '@/lib/api-auth';
import { logServerError } from '@/lib/error-log';

const reportSchema = z.object({
  targetId: z.string().min(1).max(100),
  targetType: z.enum(['profile', 'business', 'post', 'job', 'group', 'event', 'message', 'recommendation']),
  reason: z.enum(['FAKE_PROFILE', 'SPAM', 'INAPPROPRIATE', 'OTHER']),
  message: z.string().trim().max(1000).optional(),
});

// Targets are checked to exist. You cannot report yourself or your own content, and each person reports a target once.
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const limited = await rateLimitRequest(request, 'reports:create', 10, 3600);
    if (limited) return limited;
    const parsed = reportSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid report' }, { status: 400 });
    }
    const { targetId, targetType, reason, message } = parsed.data;
    const reporterId = auth.userId;

    const notFound = () => NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
    const own = () => NextResponse.json({ success: false, error: 'You cannot report your own content' }, { status: 400 });
    let columns: Record<string, string> = {};
    let existingWhere: Record<string, string> = {};

    if (targetType === 'profile') {
      const p = await prisma.personalProfile.findUnique({ where: { userId: targetId }, select: { userId: true } });
      if (!p) return notFound();
      if (p.userId === reporterId) return own();
      columns = { targetPersonalProfileId: targetId };
      existingWhere = { targetPersonalProfileId: targetId };
    } else if (targetType === 'business') {
      const b = await prisma.businessPage.findUnique({ where: { id: targetId }, select: { ownerId: true } });
      if (!b) return notFound();
      if (b.ownerId === reporterId) return own();
      columns = { targetBusinessPageId: targetId };
      existingWhere = { targetBusinessPageId: targetId };
    } else if (targetType === 'post') {
      const p = await prisma.post.findUnique({ where: { id: targetId, deletedAt: null }, select: { authorId: true } });
      if (!p) return notFound();
      if (p.authorId === reporterId) return own();
      columns = { targetPostId: targetId };
      existingWhere = { targetPostId: targetId };
    } else if (targetType === 'job') {
      const j = await prisma.job.findUnique({ where: { id: targetId }, select: { posterId: true, status: true } });
      if (!j || j.status === 'DRAFT') return notFound();
      if (j.posterId === reporterId) return own();
      columns = { targetJobId: targetId };
      existingWhere = { targetJobId: targetId };
    } else if (targetType === 'group') {
      const g = await prisma.group.findUnique({ where: { id: targetId }, select: { id: true } });
      if (!g) return notFound();
      columns = { targetGroupId: targetId };
      existingWhere = { targetGroupId: targetId };
    } else if (targetType === 'message') {
      const m = await prisma.message.findUnique({ where: { id: targetId }, select: { senderId: true, conversation: { select: { userAId: true, userBId: true } } } });
      if (!m) return notFound();
      if (m.conversation.userAId !== reporterId && m.conversation.userBId !== reporterId) return notFound();
      if (m.senderId === reporterId) return own();
      columns = { targetMessageId: targetId };
      existingWhere = { targetMessageId: targetId };
    } else if (targetType === 'recommendation') {
      const rec = await prisma.recommendation.findUnique({ where: { id: targetId }, select: { fromUserId: true, toUserId: true } });
      if (!rec || (rec.fromUserId !== reporterId && rec.toUserId !== reporterId)) return notFound();
      if (rec.fromUserId === reporterId) return own();
      columns = { targetRecommendationId: targetId };
      existingWhere = { targetRecommendationId: targetId };
    } else if (targetType === 'event') {
      const e = await prisma.event.findUnique({ where: { id: targetId }, select: { organizerId: true } });
      if (!e) return notFound();
      if (e.organizerId === reporterId) return own();
      columns = { targetEventId: targetId };
      existingWhere = { targetEventId: targetId };
    }

    const already = await prisma.report.findFirst({ where: { reporterId, ...existingWhere }, select: { id: true } });
    if (already) {
      return NextResponse.json({ success: false, error: 'You have already reported this' }, { status: 409 });
    }

    const report = await prisma.report.create({
      data: { reporterId, reason, message: message || null, ...columns },
    });

    // Auto-suspension is for profiles and businesses only
    const suspended =
      targetType === 'profile' || targetType === 'business'
        ? await checkAndAutoSuspend(targetId, targetType)
        : false;

    return NextResponse.json({ success: true, data: report, autoSuspended: suspended }, { status: 201 });
  } catch (error) {
    logServerError('Report error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const auth = await requireModerator();
  if (!auth.ok) return auth.response;

  try {
    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get('status');

    const where: any = {};
    if (status) {
      where.status = status;
    }

    const reports = await prisma.report.findMany({
      where,
      include: {
        reporter: {
          select: { id: true, email: true },
        },
        targetPersonalProfile: {
          select: { userId: true, name: true, username: true },
        },
        targetBusinessPage: {
          select: { id: true, name: true, slug: true },
        },
        targetPost: { select: { id: true, content: true, deletedAt: true } },
        targetJob: { select: { id: true, title: true, status: true } },
        targetGroup: { select: { id: true, name: true } },
        targetEvent: { select: { id: true, title: true } },
        targetMessage: { select: { id: true, body: true, createdAt: true } },
        targetRecommendation: { select: { id: true, body: true, status: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({
      success: true,
      data: reports,
    });
  } catch (error) {
    logServerError('Fetch reports error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
