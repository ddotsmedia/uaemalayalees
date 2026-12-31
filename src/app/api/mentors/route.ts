import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { logServerError } from '@/lib/error-log';

// Active mentors, optionally filtered by topic. Members only.
export async function GET(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const topic = request.nextUrl.searchParams.get('topic')?.trim().toLowerCase() || null;
  const mentors = await prisma.mentorProfile.findMany({
    where: { active: true, ...(topic ? { topics: { has: topic } } : {}) },
    take: 100,
    select: { userId: true, topics: true, capacity: true, user: { select: { personalProfile: { select: { name: true, username: true, headline: true } } } } },
  });
  return NextResponse.json({ success: true, data: mentors });
}

const mentorSchema = z.object({
  topics: z.array(z.string().trim().min(2).max(30)).max(8),
  capacity: z.number().int().min(1).max(5),
  active: z.boolean(),
});

// Become a mentor, or update your topics and capacity.
export async function PUT(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const parsed = mentorSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
    const profile = await prisma.personalProfile.findUnique({ where: { userId: auth.userId }, select: { id: true } });
    if (!profile) return NextResponse.json({ success: false, error: 'Create your profile first' }, { status: 400 });
    const topics = [...new Set(parsed.data.topics.map(t => t.toLowerCase()))];
    const row = await prisma.mentorProfile.upsert({
      where: { userId: auth.userId },
      create: { userId: auth.userId, topics, capacity: parsed.data.capacity, active: parsed.data.active },
      update: { topics, capacity: parsed.data.capacity, active: parsed.data.active },
      select: { userId: true, topics: true, capacity: true, active: true },
    });
    return NextResponse.json({ success: true, data: row });
  } catch (error) {
    logServerError('Mentor profile error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
