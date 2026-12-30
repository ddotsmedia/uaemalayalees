import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/api-auth';
import { audit } from '@/lib/admin';

const schema = z.object({
  title: z.string().trim().min(3).max(120),
  body: z.string().trim().min(5).max(1000),
  active: z.boolean().default(false),
  startsAt: z.string().datetime().nullable().optional(),
  endsAt: z.string().datetime().nullable().optional(),
  notifyAll: z.boolean().default(false),
});

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const rows = await prisma.announcement.findMany({ orderBy: { createdAt: 'desc' }, take: 50 });
  return NextResponse.json({ success: true, data: rows });
}

// Creates an announcement. Active ones show as a site banner in their window. notifyAll also sends an alert to every active member.
export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  const d = parsed.data;
  const row = await prisma.announcement.create({
    data: {
      title: d.title, body: d.body, active: d.active, createdBy: auth.userId,
      startsAt: d.startsAt ? new Date(d.startsAt) : null, endsAt: d.endsAt ? new Date(d.endsAt) : null,
    },
  });
  let alerted = 0;
  if (d.notifyAll) {
    const members = await prisma.user.findMany({ where: { active: true }, select: { id: true }, take: 50000 });
    for (let i = 0; i < members.length; i += 500) {
      const chunk = members.slice(i, i + 500);
      await prisma.notification.createMany({ data: chunk.map(m => ({ recipientId: m.id, actorId: auth.userId, type: 'announcement' })) });
    }
    alerted = members.length;
  }
  await audit(auth.userId, 'create', 'announcement', row.id, { active: d.active, alerted });
  return NextResponse.json({ success: true, data: { id: row.id, alerted } }, { status: 201 });
}
