import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { isBlockedEitherWay } from '@/lib/blocks';
import { rateLimitRequest } from '@/lib/rate-limit';
import { connectionIds } from '@/lib/network';
import { featureOn } from '@/lib/admin';
import { logServerError } from '@/lib/error-log';

const referralSchema = z.object({
  jobId: z.string().min(1),
  toUserId: z.string().min(1),
  note: z.string().trim().min(20, 'Write at least 20 characters').max(500),
});

// Ask a connection who works at the job's company for a referral.
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    if (!(await featureOn('referrals'))) return NextResponse.json({ success: false, error: 'Referral requests are paused right now' }, { status: 503 });
    const limited = await rateLimitRequest(request, 'referrals:create', 20, 86400);
    if (limited) return limited;
    const parsed = referralSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
    const { jobId, toUserId, note } = parsed.data;
    const job = await prisma.job.findUnique({ where: { id: jobId }, select: { company: true, status: true, posterId: true } });
    if (!job || job.status !== 'OPEN') return NextResponse.json({ success: false, error: 'Job not found' }, { status: 404 });
    if (!(await connectionIds(auth.userId)).includes(toUserId)) return NextResponse.json({ success: false, error: 'You can only ask your connections' }, { status: 403 });
    if (await isBlockedEitherWay(auth.userId, toUserId)) return NextResponse.json({ success: false, error: 'You cannot ask this person' }, { status: 403 });
    const worksThere = await prisma.experience.findFirst({
      where: { company: { equals: job.company, mode: 'insensitive' }, profile: { userId: toUserId } },
      select: { id: true },
    });
    if (!worksThere) return NextResponse.json({ success: false, error: 'This person does not list work at the company' }, { status: 400 });
    const row = await prisma.referralRequest.create({ data: { jobId, fromUserId: auth.userId, toUserId, note }, select: { id: true, status: true } }).catch(() => null);
    if (!row) return NextResponse.json({ success: false, error: 'You have already asked this person about this job' }, { status: 409 });
    return NextResponse.json({ success: true, data: row }, { status: 201 });
  } catch (error) {
    logServerError('Referral error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
