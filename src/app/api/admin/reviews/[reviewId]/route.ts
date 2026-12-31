import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/api-auth';
import { logServerError } from '@/lib/error-log';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ reviewId: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  try {
    const { reviewId } = await params;
    const body = await request.json();
    const { approved } = body;

    if (approved === undefined) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields' },
        { status: 400 }
      );
    }

    const review = await prisma.review.findUnique({
      where: { id: reviewId },
    });

    if (!review) {
      return NextResponse.json(
        { success: false, error: 'Review not found' },
        { status: 404 }
      );
    }

    const updatedReview = await prisma.review.update({
      where: { id: reviewId },
      data: {
        approved,
        approvedBy: auth.userId,
        approvedAt: new Date(),
      },
      include: {
        author: {
          select: { personalProfile: { select: { name: true } } },
        },
      },
    });

    // Log compliance action
    await prisma.auditLog.create({
      data: {
        userId: auth.userId,
        action: approved ? 'approve_review' : 'reject_review',
        resource: 'review',
        resourceId: reviewId,
        changes: { approved, targetId: review.targetId },
      },
    });

    return NextResponse.json({
      success: true,
      message: approved ? 'Review approved' : 'Review rejected',
      data: updatedReview,
    });
  } catch (error) {
    logServerError('Review approval error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
