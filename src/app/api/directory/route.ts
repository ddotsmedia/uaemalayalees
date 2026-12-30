import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/api-auth';
import { directorySchema } from '@/lib/listings';

// Public directory: active entries only.
export async function GET(request: NextRequest) {
  try {
    const category = request.nextUrl.searchParams.get('category');
    const entries = await prisma.directoryEntry.findMany({
      where: { active: true, ...(category ? { category } : {}) },
      select: { id: true, category: true, name: true, emirate: true, phone: true, website: true, note: true, verifiedAt: true },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
      take: 200,
    });
    return NextResponse.json({ success: true, data: entries });
  } catch (error) {
    console.error('List directory error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

// Admin adds an entry. Nothing is invented: admins supply the details.
export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  try {
    const parsed = directorySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
    const { verified, ...rest } = parsed.data;
    const entry = await prisma.directoryEntry.create({
      data: { ...rest, verifiedAt: verified ? new Date() : null },
      select: { id: true, name: true, category: true },
    });
    return NextResponse.json({ success: true, data: entry }, { status: 201 });
  } catch (error) {
    console.error('Create directory error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
