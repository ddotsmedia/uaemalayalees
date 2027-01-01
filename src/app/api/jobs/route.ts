import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { accountAllows } from '@/lib/account-limits';
import { jobInputSchema, openJobWhere, JOB_POST_NEW_ACCOUNT_PER_DAY, JOB_POST_PER_DAY } from '@/lib/jobs';
import { logServerError } from '@/lib/error-log';

const PUBLIC_JOB = {
  id: true,
  title: true,
  company: true,
  emirate: true,
  area: true,
  status: true,
  createdAt: true,
  poster: { select: { personalProfile: { select: { verified: true } } } },
} as const;

// Open jobs only. Drafts and closed jobs are not listed.
export async function GET(request: NextRequest) {
  try {
    const emirate = request.nextUrl.searchParams.get('emirate');
    const jobs = await prisma.job.findMany({
      where: { ...openJobWhere(), ...(emirate ? { emirate } : {}) },
      select: PUBLIC_JOB,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return NextResponse.json({
      success: true,
      data: jobs.map(j => ({ ...j, posterVerified: !!j.poster.personalProfile?.verified, poster: undefined })),
    });
  } catch (error) {
    logServerError('List jobs error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

// Posting requires a profile, and is limited per account per day (lower for accounts under 7 days old).
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const own = await prisma.personalProfile.findUnique({ where: { userId: auth.userId }, select: { id: true } });
    if (!own) return NextResponse.json({ success: false, error: 'Create your profile before posting a job' }, { status: 400 });

    if (!(await accountAllows(auth.userId, 'jobs:create', JOB_POST_NEW_ACCOUNT_PER_DAY, JOB_POST_PER_DAY))) {
      return NextResponse.json({ success: false, error: 'You have reached today\'s job posting limit' }, { status: 429 });
    }

    const parsed = jobInputSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
    }
    const job = await prisma.job.create({
      data: { ...parsed.data, area: parsed.data.area || null, status: parsed.data.status ?? 'DRAFT', posterId: auth.userId },
      select: { id: true, title: true, status: true, emirate: true },
    });
    return NextResponse.json({ success: true, data: job }, { status: 201 });
  } catch (error) {
    logServerError('Create job error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
