import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/permissions';
import { audit } from '@/lib/admin';

// Review queue for posts held by the blocked-word rules: publish them or remove them.
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission('content:remove');
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const body = await request.json().catch(() => null) as { action?: unknown } | null;
  if (body?.action !== 'approve' && body?.action !== 'remove') return NextResponse.json({ success: false, error: 'Action must be approve or remove' }, { status: 400 });
  const post = await prisma.post.findUnique({ where: { id }, select: { held: true } });
  if (!post || !post.held) return NextResponse.json({ success: false, error: 'This post is not in the review queue' }, { status: 404 });
  await prisma.post.update({
    where: { id },
    data: body.action === 'approve' ? { held: false } : { deletedAt: new Date(), held: false },
  });
  await audit(auth.userId, body.action === 'approve' ? 'approve' : 'remove', 'held-post', id);
  return NextResponse.json({ success: true, data: { id, action: body.action } });
}
