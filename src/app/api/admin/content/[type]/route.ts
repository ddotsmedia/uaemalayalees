import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireModerator } from '@/lib/api-auth';
import { audit } from '@/lib/admin';

const TYPES = ['post', 'comment', 'poll', 'group', 'event', 'job', 'companyUpdate'] as const;
const schema = z.object({ id: z.string().min(1).max(64), action: z.enum(['remove', 'close']) });

// Moderation actions on content. Posts and comments are soft-deleted; the rest are removed or closed. Every action is audited.
export async function POST(request: NextRequest, { params }: { params: Promise<{ type: string }> }) {
  const auth = await requireModerator();
  if (!auth.ok) return auth.response;
  const { type } = await params;
  if (!(TYPES as readonly string[]).includes(type)) return NextResponse.json({ success: false, error: 'Unknown content type' }, { status: 404 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  const { id, action } = parsed.data;
  const now = new Date();
  try {
    switch (type) {
      case 'post': await prisma.post.update({ where: { id }, data: { deletedAt: now } }); break;
      case 'comment': await prisma.comment.update({ where: { id }, data: { deletedAt: now } }); break;
      case 'poll': await prisma.poll.delete({ where: { id } }); break;
      case 'group': await prisma.group.delete({ where: { id } }); break;
      case 'event': await prisma.event.delete({ where: { id } }); break;
      case 'job': await prisma.job.update({ where: { id }, data: { status: 'CLOSED' } }); break;
      case 'companyUpdate': await prisma.companyUpdate.delete({ where: { id } }); break;
    }
  } catch {
    return NextResponse.json({ success: false, error: 'Item not found' }, { status: 404 });
  }
  await audit(auth.userId, action === 'close' ? 'close' : 'remove', type, id);
  return NextResponse.json({ success: true, data: { type, id, action } });
}
