import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/api-auth';
import { logServerError } from '@/lib/error-log';

// Unblock. Only removes your own block.
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  try {
    const { userId } = await params;
    await prisma.block.deleteMany({ where: { blockerId: auth.userId, blockedId: userId } });
    return NextResponse.json({ success: true, data: { blocked: false } });
  } catch (error) {
    logServerError('Unblock error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
