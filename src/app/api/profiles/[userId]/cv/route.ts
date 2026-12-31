import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { forbidden, requireUser } from '@/lib/api-auth';
import { getViewerId } from '@/lib/session';
import { relationshipFor } from '@/lib/relationship';
import { canView } from '@/lib/visibility';
import { CV_MAX_BYTES, deleteCv, getCv, looksLikePdf, putCv, storageBackend } from '@/lib/cv-storage';
import { rateLimitRequest } from '@/lib/rate-limit';
import { logServerError } from '@/lib/error-log';

// Keep letters, digits, dot, dash, underscore and space only. Max 120 characters.
function cleanFileName(name: string): string {
  const base = name.split(/[\/]/).pop() ?? 'cv.pdf';
  const cleaned = base.replace(/[^A-Za-z0-9._ -]/g, '').trim().slice(0, 120);
  return cleaned.toLowerCase().endsWith('.pdf') ? cleaned : `${cleaned || 'cv'}.pdf`;
}

// Owner uploads a PDF (max 5 MB). The bytes are checked, not just the declared type.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const { userId } = await params;
    if (auth.userId !== userId) return forbidden('You can only upload your own CV');

    const limited = await rateLimitRequest(request, 'cv:upload', 10, 3600);
    if (limited) return limited;
    if (storageBackend() === 'none') {
      return NextResponse.json({ success: false, error: 'CV upload is not available yet' }, { status: 503 });
    }

    const declared = Number(request.headers.get('content-length') || 0);
    if (declared > CV_MAX_BYTES + 64 * 1024) {
      return NextResponse.json({ success: false, error: 'CV must be 5 MB or smaller' }, { status: 413 });
    }

    const form = await request.formData().catch(() => null);
    const file = form?.get('cv');
    if (!(file instanceof File)) {
      return NextResponse.json({ success: false, error: 'Choose a PDF file' }, { status: 400 });
    }
    if (file.size === 0 || file.size > CV_MAX_BYTES) {
      return NextResponse.json({ success: false, error: 'CV must be 5 MB or smaller' }, { status: 413 });
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!looksLikePdf(bytes)) {
      return NextResponse.json({ success: false, error: 'The file must be a PDF' }, { status: 400 });
    }

    const key = `cv/${userId}.pdf`;
    await putCv(key, bytes);
    const fileName = cleanFileName(file.name);
    await prisma.personalProfile.update({
      where: { userId },
      data: { cvKey: key, cvFileName: fileName },
    });
    return NextResponse.json({ success: true, data: { fileName } }, { status: 201 });
  } catch (error) {
    logServerError('CV upload error:', error);
    return NextResponse.json({ success: false, error: 'Could not save the CV' }, { status: 500 });
  }
}

// Downloads follow the owner's CV visibility setting, checked on the server.
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const { userId } = await params;
    const profile = await prisma.personalProfile.findUnique({
      where: { userId },
      select: { cvKey: true, cvFileName: true, cvVisibility: true },
    });
    if (!profile || !profile.cvKey) {
      return NextResponse.json({ success: false, error: 'No CV' }, { status: 404 });
    }
    const relationship = await relationshipFor(await getViewerId(), userId);
    if (!canView(profile.cvVisibility, relationship)) {
      return forbidden('This CV is private');
    }
    const bytes = await getCv(profile.cvKey);
    if (!bytes) {
      return NextResponse.json({ success: false, error: 'No CV' }, { status: 404 });
    }
    return new Response(bytes as BodyInit, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${profile.cvFileName ?? 'cv.pdf'}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    logServerError('CV download error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

// Owner removes the CV.
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const { userId } = await params;
    if (auth.userId !== userId) return forbidden('You can only remove your own CV');
    const profile = await prisma.personalProfile.findUnique({ where: { userId }, select: { cvKey: true } });
    if (profile?.cvKey) await deleteCv(profile.cvKey);
    await prisma.personalProfile.update({ where: { userId }, data: { cvKey: null, cvFileName: null } });
    return NextResponse.json({ success: true, data: { removed: true } });
  } catch (error) {
    logServerError('CV delete error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
