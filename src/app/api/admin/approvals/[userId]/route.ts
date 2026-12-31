import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/permissions';
import { audit } from '@/lib/admin';

const schema = z.discriminatedUnion('decision', [
  z.object({ decision: z.literal('approve') }),
  z.object({ decision: z.literal('reject'), reason: z.string().trim().min(10, 'Give a reason of at least 10 characters').max(300) }),
]);

// Approve or reject a member's professional listing. A rejection needs a reason. The member is told either way.
export async function POST(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const auth = await requirePermission('member:verify');
  if (!auth.ok) return auth.response;
  const { userId } = await params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 });
  const profile = await prisma.personalProfile.findUnique({ where: { userId }, select: { id: true, approvalStatus: true, listed: true } });
  if (!profile) return NextResponse.json({ success: false, error: 'Profile not found' }, { status: 404 });
  if (profile.approvalStatus !== 'PENDING') return NextResponse.json({ success: false, error: 'This listing is not waiting for approval' }, { status: 409 });
  const approved = parsed.data.decision === 'approve';
  const note = parsed.data.decision === 'reject' ? parsed.data.reason : null;
  await prisma.$transaction(async tx => {
    await tx.personalProfile.update({
      where: { id: profile.id },
      data: { approvalStatus: approved ? 'APPROVED' : 'REJECTED', approvalNote: note, approvalUpdatedAt: new Date(), ...(approved ? {} : { listed: false }) },
    });
    await tx.notification.create({ data: { recipientId: userId, actorId: auth.userId, type: approved ? 'profile_approved' : 'profile_rejected' } });
  });
  await audit(auth.userId, approved ? 'approve' : 'reject', 'professional-listing', userId, note ? { reason: note } : undefined);
  return NextResponse.json({ success: true, data: { approvalStatus: approved ? 'APPROVED' : 'REJECTED' } });
}
