import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { forbidden, isAdminUser, requireUser } from '@/lib/api-auth';
import { getCv } from '@/lib/cv-storage';
import { logServerError } from '@/lib/error-log';

// The CV sent with an application: the job's poster and admins only.
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ applicationId: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const { applicationId } = await params;
    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      select: { cvKey: true, cvFileName: true, job: { select: { posterId: true } } },
    });
    if (!application || !application.cvKey) {
      return NextResponse.json({ success: false, error: 'No CV' }, { status: 404 });
    }
    if (application.job.posterId !== auth.userId && !(await isAdminUser(auth.userId))) {
      return forbidden('Only the poster can open this CV');
    }
    const bytes = await getCv(application.cvKey);
    if (!bytes) return NextResponse.json({ success: false, error: 'No CV' }, { status: 404 });
    return new Response(bytes as BodyInit, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${application.cvFileName ?? 'cv.pdf'}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    logServerError('Application CV error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
