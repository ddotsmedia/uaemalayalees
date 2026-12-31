import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/permissions';
import { audit } from '@/lib/admin';

// Blocked words. HOLD sends a matching post to the review queue; REJECT refuses it.
export async function GET() {
  const auth = await requirePermission('content:rules');
  if (!auth.ok) return auth.response;
  const rows = await prisma.blockedTerm.findMany({ orderBy: { createdAt: 'desc' }, take: 500, select: { id: true, term: true, action: true, createdAt: true } });
  return NextResponse.json({ success: true, data: rows });
}

const schema = z.object({ term: z.string().trim().toLowerCase().min(2).max(40), action: z.enum(['HOLD', 'REJECT']) });

export async function POST(request: NextRequest) {
  const auth = await requirePermission('content:rules');
  if (!auth.ok) return auth.response;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  const row = await prisma.blockedTerm.upsert({
    where: { term: parsed.data.term },
    create: { term: parsed.data.term, action: parsed.data.action, createdById: auth.userId },
    update: { action: parsed.data.action },
    select: { id: true, term: true, action: true },
  });
  await audit(auth.userId, 'create', 'blocked-term', row.id, { action: row.action });
  return NextResponse.json({ success: true, data: row }, { status: 201 });
}
