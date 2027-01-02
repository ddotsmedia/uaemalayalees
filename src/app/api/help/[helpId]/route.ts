import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { forbidden, isAdminUser, requireUser } from '@/lib/api-auth';

// The author (or an admin) closes a request.
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ helpId: string }> }) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const { helpId } = await params;
  const row = await prisma.helpRequest.findUnique({ where: { id: helpId }, select: { userId: true } });
  if (!row) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
  if (row.userId !== auth.userId && !(await isAdminUser(auth.userId))) return forbidden('Only the author can close this');
  await prisma.helpRequest.update({ where: { id: helpId }, data: { open: false } });
  return NextResponse.json({ success: true });
}
