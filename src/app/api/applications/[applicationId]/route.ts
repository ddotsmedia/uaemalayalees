import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { forbidden, requireUser } from '@/lib/api-auth';
import { APPLICATION_STATUSES } from '@/lib/jobs';

const schema = z.object({ status: z.enum(APPLICATION_STATUSES) });

// The job poster marks an application; the applicant sees the mark.
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ applicationId: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const { applicationId } = await params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ success: false, error: 'Invalid input' }, { status: 400 });
  const application = await prisma.application.findUnique({ where: { id: applicationId }, select: { job: { select: { posterId: true } } } });
  if (!application) return NextResponse.json({ success: false, error: 'Application not found' }, { status: 404 });
  if (application.job.posterId !== auth.userId) return forbidden('Only the poster can update this application');
  await prisma.application.update({ where: { id: applicationId }, data: { status: parsed.data.status } });
  return NextResponse.json({ success: true, data: parsed.data });
}
