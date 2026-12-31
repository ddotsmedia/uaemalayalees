import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { logServerError } from '@/lib/error-log';

// Who viewed my profile in the last 30 days. Only members who have not opted out are ever recorded.
export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const since = new Date(Date.now() - 30 * 86400000);
    const views = await prisma.profileView.findMany({
      where: { profileUserId: auth.userId, day: { gte: since } },
      orderBy: { day: 'desc' },
      take: 100,
      select: { day: true, viewer: { select: { personalProfile: { select: { name: true, username: true, headline: true } } } } },
    });
    return NextResponse.json({
      success: true,
      data: views.map(v => ({ day: v.day, name: v.viewer.personalProfile?.name ?? null, username: v.viewer.personalProfile?.username ?? null, headline: v.viewer.personalProfile?.headline ?? null })),
    });
  } catch (error) {
    logServerError('Profile views error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
