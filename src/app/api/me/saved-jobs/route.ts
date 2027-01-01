import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { rateLimitRequest } from '@/lib/rate-limit';

const schema = z.object({ jobId: z.string().min(1).max(40), saved: z.boolean() });

// A member's private list of saved jobs.
export async function PUT(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = await rateLimitRequest(request, 'jobs:save', 200, 3600);
  if (limited) return limited;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ success: false, error: 'Invalid input' }, { status: 400 });
  const { jobId, saved } = parsed.data;
  if (!saved) await prisma.savedJob.deleteMany({ where: { userId: auth.userId, jobId } });
  else {
    const job = await prisma.job.findFirst({ where: { id: jobId, status: { not: 'DRAFT' } }, select: { id: true } });
    if (!job) return NextResponse.json({ success: false, error: 'Job not found' }, { status: 404 });
    await prisma.savedJob.upsert({ where: { userId_jobId: { userId: auth.userId, jobId } }, create: { userId: auth.userId, jobId }, update: {} });
  }
  return NextResponse.json({ success: true, data: { saved } });
}
