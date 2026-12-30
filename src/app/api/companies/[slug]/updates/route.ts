import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { featureOn } from '@/lib/admin';
import { companyNameFromSlug, worksAt } from '@/lib/company';
import { rateLimitRequest } from '@/lib/rate-limit';

const schema = z.object({ body: z.string().trim().min(10, 'Write at least 10 characters').max(1000) });

// A company update. Only members who list work at the company can post; followers see it on the company page.
export async function POST(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = await rateLimitRequest(request, 'company:update', 10, 86400);
  if (limited) return limited;
  if (!(await featureOn('companyUpdates'))) return NextResponse.json({ success: false, error: 'Company updates are paused right now' }, { status: 503 });
  const name = await companyNameFromSlug((await params).slug);
  if (!name) return NextResponse.json({ success: false, error: 'Company not found' }, { status: 404 });
  if (!(await worksAt(auth.userId, name))) return NextResponse.json({ success: false, error: 'Only people who list work at this company can post updates' }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  const row = await prisma.companyUpdate.create({ data: { company: name, authorId: auth.userId, body: parsed.data.body }, select: { id: true, createdAt: true } });
  return NextResponse.json({ success: true, data: row }, { status: 201 });
}
