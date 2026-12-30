import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getViewerId } from '@/lib/session';
import { companyNameFromSlug } from '@/lib/company';

// Company page data for members: follower count, the viewer's follow state and recent updates.
export async function GET(_request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const viewerId = await getViewerId();
  if (!viewerId) return NextResponse.json({ success: false, error: 'Sign in required' }, { status: 401 });
  const { slug } = await params;
  const name = await companyNameFromSlug(slug);
  if (!name) return NextResponse.json({ success: false, error: 'Company not found' }, { status: 404 });
  const [followers, following, updates] = await Promise.all([
    prisma.companyFollow.count({ where: { company: name } }),
    prisma.companyFollow.findUnique({ where: { userId_company: { userId: viewerId, company: name } }, select: { userId: true } }),
    prisma.companyUpdate.findMany({ where: { company: name }, orderBy: { createdAt: 'desc' }, take: 20, select: { id: true, body: true, createdAt: true, author: { select: { personalProfile: { select: { name: true, username: true } } } } } }),
  ]);
  return NextResponse.json({ success: true, data: { name, followers, following: !!following, updates } });
}
