import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { isGroupSlug, JOIN_COOKIE, joinGroup } from '@/lib/group-join';

// Registration link for one group: /join/<slug>. Members join at once; new people register first.
export async function GET(_request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const base = process.env.NEXTAUTH_URL || 'https://uaemalayalees.com';
  const to = (path: string) => NextResponse.redirect(new URL(path, base));
  const group = isGroupSlug(slug) ? await prisma.group.findUnique({ where: { slug }, select: { id: true, joinApproval: true } }) : null;
  if (!group) return to('/groups');

  const store = await cookies();
  const viewerId = await getViewerId();
  const profile = viewerId ? await prisma.personalProfile.findUnique({ where: { userId: viewerId }, select: { id: true } }) : null;
  if (viewerId && profile) {
    await joinGroup(viewerId, group);
    store.delete(JOIN_COOKIE);
    return to(`/groups/${group.id}`);
  }
  store.set(JOIN_COOKIE, slug, { httpOnly: true, sameSite: 'lax', secure: base.startsWith('https'), path: '/', maxAge: 3600 });
  return to(viewerId ? '/onboarding' : '/auth/signin');
}

export const dynamic = 'force-dynamic';
