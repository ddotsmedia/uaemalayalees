import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { rateLimitRequest } from '@/lib/rate-limit';
import { newInviteCode } from '@/lib/invites';

// A member's own invite link. The same link is reused until it expires or fills up.
export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = await rateLimitRequest(request, 'invite:mine', 20, 3600);
  if (limited) return limited;
  const profile = await prisma.personalProfile.findUnique({ where: { userId: auth.userId }, select: { id: true } });
  if (!profile) return NextResponse.json({ success: false, error: 'Create your profile first' }, { status: 400 });

  const mine = await prisma.inviteLink.findMany({ where: { createdById: auth.userId }, orderBy: { createdAt: 'desc' }, take: 50, select: { code: true, uses: true, maxUses: true, expiresAt: true, revokedAt: true } });
  const joined = mine.reduce((n, i) => n + i.uses, 0);
  let code = mine.find(i => !i.revokedAt && i.expiresAt > new Date() && i.uses < i.maxUses)?.code;
  // A member whose link was revoked by staff does not get a new one.
  if (!code && mine.some(i => i.revokedAt)) return NextResponse.json({ success: false, error: 'Invites are turned off for this account' }, { status: 403 });
  if (!code) {
    code = newInviteCode();
    await prisma.inviteLink.create({ data: { code, createdById: auth.userId, maxUses: 50, expiresAt: new Date(Date.now() + 90 * 86400000) } });
  }
  const base = (process.env.NEXTAUTH_URL || 'https://uaemalayalees.com').replace(/\/$/, '');
  return NextResponse.json({ success: true, data: { url: `${base}/invite/${code}`, joined } });
}
