import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/api-auth';
import { directorySchema } from '@/lib/listings';

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  try {
    const { id } = await params;
    const parsed = directorySchema.partial().safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
    const { verified, ...rest } = parsed.data;
    const entry = await prisma.directoryEntry.update({
      where: { id },
      data: { ...rest, ...(verified !== undefined ? { verifiedAt: verified ? new Date() : null } : {}) },
      select: { id: true, name: true, active: true },
    });
    return NextResponse.json({ success: true, data: entry });
  } catch (error) {
    console.error('Update directory error:', error);
    return NextResponse.json({ success: false, error: 'Entry not found or invalid' }, { status: 404 });
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  try {
    const { id } = await params;
    await prisma.directoryEntry.update({ where: { id }, data: { active: false } });
    return NextResponse.json({ success: true, data: { hidden: true } });
  } catch (error) {
    console.error('Hide directory error:', error);
    return NextResponse.json({ success: false, error: 'Entry not found' }, { status: 404 });
  }
}
