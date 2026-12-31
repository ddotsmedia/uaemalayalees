import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { forbidden, requireUser } from '@/lib/api-auth';
import { canManageBusiness } from '@/lib/business-access';
import { logServerError } from '@/lib/error-log';

const AD_TYPES = ['sponsored_post', 'featured_placement'];

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ businessId: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const { businessId } = await params;
    if (!(await canManageBusiness(auth.userId, businessId))) {
      return forbidden('You do not manage this business');
    }
    const body = await request.json();
    const { type, postId, duration, budget, dailyCap } = body;

    if (!type || !postId || !duration || !budget) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields' },
        { status: 400 }
      );
    }

    if (!AD_TYPES.includes(type)) {
      return NextResponse.json(
        { success: false, error: 'Invalid ad type' },
        { status: 400 }
      );
    }

    // Verify business exists
    const business = await prisma.businessPage.findUnique({
      where: { id: businessId },
    });

    if (!business) {
      return NextResponse.json(
        { success: false, error: 'Business not found' },
        { status: 404 }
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

    // Create ad (pending approval)
    const startDate = new Date();
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + duration);

    const ad = await prisma.sponsoredPost.create({
      data: {
        businessId,
        postId,
        campaignId: `campaign_${Date.now()}`,
        budget,
        dailyBudget: dailyCap || budget,
        status: 'pending', // Awaiting admin approval
        startDate,
        endDate,
      },
    });

    // Log for audit
    await prisma.auditLog.create({
      data: {
        userId: business.ownerId,
        action: 'create_ad',
        resource: 'sponsored_post',
        resourceId: ad.id,
        changes: { type, budget, duration },
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Ad created, awaiting approval',
        data: ad,
      },
      { status: 201 }
    );
  } catch (error) {
    logServerError('Ad creation error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ businessId: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const { businessId } = await params;
    if (!(await canManageBusiness(auth.userId, businessId))) {
      return forbidden('You do not manage this business');
    }

    const ads = await prisma.sponsoredPost.findMany({
      where: { businessId },
      include: {
        post: {
          select: {
            id: true,
            content: true,
            authorId: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({
      success: true,
      data: ads.map(ad => ({
        ...ad,
        roi:
          ad.clicks > 0 ? ((ad.clicks / ad.impressions) * 100).toFixed(2) : 0,
        spent: ad.budget * (ad.status === 'active' ? 1 : 0),
      })),
    });
  } catch (error) {
    logServerError('Fetch ads error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
