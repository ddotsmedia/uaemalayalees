import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/api-auth';
import { audit } from '@/lib/admin';

const schema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{2,60}$/, 'Slug: lowercase letters, digits and dashes'),
  name: z.string().trim().min(2).max(80),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  note: z.string().trim().max(300).nullable().optional(),
});

// A new festival. The date stays empty until an admin confirms it.
export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  const d = parsed.data;
  const exists = await prisma.festival.findUnique({ where: { slug: d.slug }, select: { id: true } });
  if (exists) return NextResponse.json({ success: false, error: 'A festival with this slug already exists' }, { status: 409 });
  const row = await prisma.festival.create({
    data: { slug: d.slug, name: d.name, date: d.date ? new Date(`${d.date}T00:00:00.000Z`) : null, note: d.note ?? null },
    select: { id: true, slug: true },
  });
  await audit(auth.userId, 'create', 'festival', row.id, { slug: d.slug });
  return NextResponse.json({ success: true, data: row }, { status: 201 });
}
