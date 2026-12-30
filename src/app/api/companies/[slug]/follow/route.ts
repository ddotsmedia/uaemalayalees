import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { companyNameFromSlug } from '@/lib/company';

// Follow or unfollow a company page.
export async function POST(_request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const name = await companyNameFromSlug((await params).slug);
  if (!name) return NextResponse.json({ success: false, error: 'Company not found' }, { status: 404 });
  await prisma.companyFollow.upsert({ where: { userId_company: { userId: auth.userId, company: name } }, create: { userId: auth.userId, company: name }, update: {} });
  return NextResponse.json({ success: true, data: { following: true } }, { status: 201 });
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const name = await companyNameFromSlug((await params).slug);
  if (!name) return NextResponse.json({ success: false, error: 'Company not found' }, { status: 404 });
  await prisma.companyFollow.deleteMany({ where: { userId: auth.userId, company: name } });
  return NextResponse.json({ success: true, data: { following: false } });
}
