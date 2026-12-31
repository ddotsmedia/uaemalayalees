import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/permissions';
import { audit } from '@/lib/admin';

const schema = z.object({
  status: z.enum(['NEW', 'READ', 'DONE']).optional(),
  internalNote: z.string().trim().max(2000).nullable().optional(),
});

// Staff update a feedback item: status and an internal note the sender never sees.
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission('feedback');
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  const row = await prisma.feedback.update({
    where: { id },
    data: { ...(parsed.data.status ? { status: parsed.data.status } : {}), ...(parsed.data.internalNote !== undefined ? { internalNote: parsed.data.internalNote } : {}) },
    select: { id: true, status: true },
  }).catch(() => null);
  if (!row) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
  await audit(auth.userId, 'update', 'feedback', id, { status: parsed.data.status ?? null });
  return NextResponse.json({ success: true, data: row });
}
