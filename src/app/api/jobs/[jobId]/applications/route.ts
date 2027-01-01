import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { forbidden, isAdminUser, requireUser } from '@/lib/api-auth';
import { deleteCv, getCv, looksLikePdf, putCv, storageBackend, CV_MAX_BYTES } from '@/lib/cv-storage';
import { isBlockedEitherWay } from '@/lib/blocks';
import { accountAllows } from '@/lib/account-limits';
import { logServerError } from '@/lib/error-log';
import { isPastClosing } from '@/lib/jobs';

// Only the poster (or an admin) sees who applied.
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const { jobId } = await params;
    const job = await prisma.job.findUnique({ where: { id: jobId }, select: { posterId: true } });
    if (!job) return NextResponse.json({ success: false, error: 'Job not found' }, { status: 404 });
    if (job.posterId !== auth.userId && !(await isAdminUser(auth.userId))) {
      return forbidden('Only the poster can see applicants');
    }
    const applications = await prisma.application.findMany({
      where: { jobId },
      select: {
        id: true,
        cvFileName: true,
        note: true,
        createdAt: true,
        applicant: { select: { personalProfile: { select: { username: true, name: true, headline: true } } } },
      },
      orderBy: { createdAt: 'asc' },
    });
    return NextResponse.json({ success: true, data: applications });
  } catch (error) {
    logServerError('List applicants error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

// Apply with a CV: upload a PDF with the form, or use the CV on your profile. One application per person per job.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const { jobId } = await params;
    const job = await prisma.job.findUnique({ where: { id: jobId }, select: { status: true, posterId: true, closesAt: true } });
    if (!job || job.status !== 'OPEN' || isPastClosing(job.closesAt)) {
      return NextResponse.json({ success: false, error: 'This job is not open for applications' }, { status: 404 });
    }
    if (job.posterId === auth.userId) return forbidden('You cannot apply to your own job');
    if (await isBlockedEitherWay(auth.userId, job.posterId)) return forbidden('You cannot apply to this job');

    if (!(await accountAllows(auth.userId, 'applications:create', 3, 30))) {
      return NextResponse.json({ success: false, error: 'You have reached today\'s application limit' }, { status: 429 });
    }
    const existing = await prisma.application.findUnique({
      where: { jobId_applicantId: { jobId, applicantId: auth.userId } },
      select: { id: true },
    });
    if (existing) return NextResponse.json({ success: false, error: 'You have already applied' }, { status: 409 });

    const form = await request.formData().catch(() => null);
    const upload = form?.get('cv');
    const note = typeof form?.get('note') === 'string' ? String(form?.get('note')).trim().slice(0, 1000) : '';

    let bytes: Uint8Array | null = null;
    let fileName: string | null = null;
    // Applying works without file storage; only attaching a CV needs it.
    const canStore = storageBackend() !== 'none';
    if (upload instanceof File && upload.size > 0) {
      if (!canStore) return NextResponse.json({ success: false, error: 'CV upload is not available yet' }, { status: 503 });
      if (upload.size > CV_MAX_BYTES) return NextResponse.json({ success: false, error: 'CV must be 5 MB or smaller' }, { status: 413 });
      bytes = new Uint8Array(await upload.arrayBuffer());
      fileName = upload.name.replace(/[^A-Za-z0-9._ -]/g, '').slice(0, 120) || 'cv.pdf';
    } else {
      const profile = await prisma.personalProfile.findUnique({
        where: { userId: auth.userId },
        select: { cvKey: true, cvFileName: true },
      });
      if (canStore && profile?.cvKey) {
        bytes = await getCv(profile.cvKey);
        fileName = profile.cvFileName;
      }
    }
    // A CV is optional. Uploads are only stored when file storage is switched on.
    if (bytes && !looksLikePdf(bytes)) {
      return NextResponse.json({ success: false, error: 'The CV must be a PDF' }, { status: 400 });
    }

    const application = await prisma.application.create({
      data: { jobId, applicantId: auth.userId, note: note || null, cvFileName: fileName },
      select: { id: true },
    });
    if (bytes) {
      const key = `jobcv/${application.id}.pdf`;
      await putCv(key, bytes);
      await prisma.application.update({ where: { id: application.id }, data: { cvKey: key } });
    }
    return NextResponse.json({ success: true, data: { id: application.id } }, { status: 201 });
  } catch (error) {
    logServerError('Apply error:', error);
    return NextResponse.json({ success: false, error: 'Could not send your application' }, { status: 500 });
  }
}

// An applicant withdraws their own application.
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ jobId: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const { jobId } = await params;
  const where = { jobId_applicantId: { jobId, applicantId: auth.userId } };
  const application = await prisma.application.findUnique({ where, select: { cvKey: true } });
  if (!application) return NextResponse.json({ success: false, error: 'Application not found' }, { status: 404 });
  if (application.cvKey && storageBackend() !== 'none') await deleteCv(application.cvKey).catch(e => logServerError('Delete CV error:', e));
  await prisma.application.delete({ where });
  return NextResponse.json({ success: true, data: { withdrawn: true } });
}
