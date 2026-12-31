import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/permissions';
import { audit } from '@/lib/admin';
import { isPageKey as isKey } from '@/lib/pages';


const schema = z.object({
  titleEn: z.string().trim().min(3).max(160),
  bodyEn: z.string().trim().min(10).max(20000),
  titleMl: z.string().trim().max(160).nullable().optional(),
  bodyMl: z.string().trim().max(20000).nullable().optional(),
});

export async function GET(_request: NextRequest, { params }: { params: Promise<{ key: string }> }) {
  const auth = await requirePermission('content:pages');
  if (!auth.ok) return auth.response;
  const { key } = await params;
  if (!isKey(key)) return NextResponse.json({ success: false, error: 'Unknown page' }, { status: 404 });
  const row = await prisma.pageContent.findUnique({ where: { key } });
  return NextResponse.json({ success: true, data: row });
}

// Saving keeps the previous text as a revision, so every change can be read back and compared.
export async function PUT(request: NextRequest, { params }: { params: Promise<{ key: string }> }) {
  const auth = await requirePermission('content:pages');
  if (!auth.ok) return auth.response;
  const { key } = await params;
  if (!isKey(key)) return NextResponse.json({ success: false, error: 'Unknown page' }, { status: 404 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  const d = parsed.data;
  const before = await prisma.pageContent.findUnique({ where: { key } });
  await prisma.$transaction(async tx => {
    if (before) await tx.pageRevision.create({ data: { pageKey: key, titleEn: before.titleEn, bodyEn: before.bodyEn, createdBy: before.updatedBy ?? auth.userId } });
    await tx.pageContent.upsert({
      where: { key },
      create: { key, titleEn: d.titleEn, bodyEn: d.bodyEn, titleMl: d.titleMl ?? null, bodyMl: d.bodyMl ?? null, updatedBy: auth.userId },
      update: { titleEn: d.titleEn, bodyEn: d.bodyEn, titleMl: d.titleMl ?? null, bodyMl: d.bodyMl ?? null, updatedBy: auth.userId },
    });
  });
  await audit(auth.userId, 'update', 'page', key, { revision: !!before });
  return NextResponse.json({ success: true, data: { key } });
}
