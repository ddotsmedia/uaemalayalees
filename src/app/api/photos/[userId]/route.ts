import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

// Profile photos are as public as the profile page. Suspended profiles show none.
export async function GET(_request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const profile = await prisma.personalProfile.findUnique({ where: { userId }, select: { active: true } });
  const row = profile?.active ? await prisma.profilePhoto.findUnique({ where: { userId }, select: { data: true } }) : null;
  if (!row) return new NextResponse(null, { status: 404 });
  return new NextResponse(new Uint8Array(row.data), {
    headers: { 'Content-Type': 'image/jpeg', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=300' },
  });
}
