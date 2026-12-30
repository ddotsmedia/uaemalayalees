import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/api-auth';
import { audit } from '@/lib/admin';

const bulkSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(100),
  action: z.enum(['suspend', 'restore']),
});

// Bulk suspend or restore. Admins and the signed-in admin are never changed by a bulk action.
export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const parsed = bulkSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  const ids = parsed.data.ids.filter(id => id !== auth.userId);
  const targets = await prisma.user.findMany({ where: { id: { in: ids }, role: { not: 'ADMIN' } }, select: { id: true } });
  const active = parsed.data.action === 'restore';
  await prisma.user.updateMany({ where: { id: { in: targets.map(t => t.id) } }, data: { active } });
  for (const t of targets) await audit(auth.userId, active ? 'restore' : 'suspend', 'user', t.id, { bulk: true });
  return NextResponse.json({ success: true, data: { changed: targets.length, skippedAdmins: ids.length - targets.length } });
}
