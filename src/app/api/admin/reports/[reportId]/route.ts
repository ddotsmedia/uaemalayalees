import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireModerator } from '@/lib/api-auth';
import { logServerError } from '@/lib/error-log';


export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ reportId: string }> }
) {
  const auth = await requireModerator();
  if (!auth.ok) return auth.response;

  try {
    const { reportId } = await params;
    const body = await request.json();
    const { status, action } = body;

    if (!status) {
      return NextResponse.json(
        { success: false, error: 'Missing status' },
        { status: 400 }
      );
    }

    // Get report
    const report = await prisma.report.findUnique({
      where: { id: reportId },
    });

    if (!report) {
      return NextResponse.json(
        { success: false, error: 'Report not found' },
        { status: 404 }
      );
    }

    // Update report
    const updatedReport = await prisma.report.update({
      where: { id: reportId },
      data: {
        status: status as any,
        actionTakenAt: status === 'ACTIONED' ? new Date() : undefined,
        actionTakenBy: auth.userId,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: auth.userId,
        action: `report_${String(status).toLowerCase()}`,
        resource: 'report',
        resourceId: reportId,
        changes: { status, action: action ?? null },
      },
    });

    // Take action if specified. 'remove' hides a post or closes a job; both are recorded in the audit log.
    if (action === 'remove' && report.targetPostId) {
      await prisma.post.update({ where: { id: report.targetPostId }, data: { deletedAt: new Date() } });
    } else if (action === 'remove' && report.targetJobId) {
      await prisma.job.update({ where: { id: report.targetJobId }, data: { status: 'CLOSED' } });
    }
    if (action === 'suspend' && report.targetPersonalProfileId) {
      await prisma.personalProfile.update({
        where: { userId: report.targetPersonalProfileId },
        data: { active: false },
      });
    } else if (action === 'suspend' && report.targetBusinessPageId) {
      await prisma.businessPage.update({
        where: { id: report.targetBusinessPageId },
        data: { active: false },
      });
    }

    return NextResponse.json({
      success: true,
      data: updatedReport,
    });
  } catch (error) {
    logServerError('Update report error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
