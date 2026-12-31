import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { forbidden, requireUser } from '@/lib/api-auth';
import { getViewerId } from '@/lib/session';
import { jobUpdateSchema } from '@/lib/jobs';
import { logServerError } from '@/lib/error-log';

// Drafts are visible to their poster only. Open and closed jobs are visible to everyone.
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  try {
    const { jobId } = await params;
    const job = await prisma.job.findUnique({
      where: { id: jobId },
      select: {
        id: true, title: true, company: true, description: true, emirate: true, area: true,
        status: true, createdAt: true, posterId: true,
        poster: { select: { personalProfile: { select: { verified: true, username: true, name: true } } } },
      },
    });
    const viewerId = await getViewerId();
    const isPoster = !!viewerId && viewerId === job?.posterId;
    if (!job || (job.status === 'DRAFT' && !isPoster)) {
      return NextResponse.json({ success: false, error: 'Job not found' }, { status: 404 });
    }
    const { poster, posterId: _posterId, ...rest } = job;
    return NextResponse.json({
      success: true,
      data: {
        ...rest,
        isPoster,
        posterVerified: !!poster.personalProfile?.verified,
        posterName: poster.personalProfile?.name ?? null,
        posterUsername: poster.personalProfile?.username ?? null,
      },
    });
  } catch (error) {
    logServerError('Get job error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const { jobId } = await params;
    const job = await prisma.job.findUnique({ where: { id: jobId }, select: { posterId: true } });
    if (!job) return NextResponse.json({ success: false, error: 'Job not found' }, { status: 404 });
    if (job.posterId !== auth.userId) return forbidden('Only the poster can edit this job');

    const parsed = jobUpdateSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
    }
    const updated = await prisma.job.update({
      where: { id: jobId },
      data: { ...parsed.data, ...(parsed.data.area !== undefined ? { area: parsed.data.area || null } : {}) },
      select: { id: true, title: true, status: true, emirate: true },
    });
    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    logServerError('Update job error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const { jobId } = await params;
    const job = await prisma.job.findUnique({ where: { id: jobId }, select: { posterId: true } });
    if (!job) return NextResponse.json({ success: false, error: 'Job not found' }, { status: 404 });
    if (job.posterId !== auth.userId) return forbidden('Only the poster can delete this job');
    await prisma.job.delete({ where: { id: jobId } });
    return NextResponse.json({ success: true, data: { deleted: true } });
  } catch (error) {
    logServerError('Delete job error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
