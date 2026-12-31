import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { logServerError } from '@/lib/error-log';

const extrasSchema = z.object({
  industry: z.string().trim().max(60).nullable().optional(),
  portfolioLinks: z.array(z.string().trim().url().max(200).refine(u => u.startsWith('https://'), 'Portfolio links must start with https://')).max(5).optional(),
  profileViewsOptOut: z.boolean().optional(),
});

// Industry, portfolio links, and the "who viewed my profile" opt-out for the signed-in member.
export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const profile = await prisma.personalProfile.findUnique({
    where: { userId: auth.userId },
    select: { industry: true, portfolioLinks: true, profileViewsOptOut: true },
  });
  if (!profile) return NextResponse.json({ success: false, error: 'Create your profile first' }, { status: 404 });
  return NextResponse.json({ success: true, data: profile });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const parsed = extrasSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
    const data = parsed.data;
    const updated = await prisma.personalProfile.update({
      where: { userId: auth.userId },
      data: {
        ...(data.industry !== undefined ? { industry: data.industry || null } : {}),
        ...(data.portfolioLinks !== undefined ? { portfolioLinks: data.portfolioLinks } : {}),
        ...(data.profileViewsOptOut !== undefined ? { profileViewsOptOut: data.profileViewsOptOut } : {}),
      },
      select: { industry: true, portfolioLinks: true, profileViewsOptOut: true },
    });
    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    logServerError('Profile extras error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
