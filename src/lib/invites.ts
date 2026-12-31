import { randomBytes } from 'crypto';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db';

export const INVITE_COOKIE = 'uam_invite';
export const INVITE_COOKIE_SECONDS = 1800;

export function newInviteCode(): string {
  // 12 characters from a readable alphabet (no 0/O/1/I).
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(12);
  return Array.from(bytes, b => alphabet[b % alphabet.length]).join('');
}

// An invite can be used while it is not revoked, not expired, and under its use limit.
export async function inviteUsable(code: string, now = new Date()) {
  const invite = await prisma.inviteLink.findUnique({ where: { code }, select: { id: true, maxUses: true, uses: true, expiresAt: true, revokedAt: true } });
  if (!invite || invite.revokedAt || invite.expiresAt <= now || invite.uses >= invite.maxUses) return null;
  return invite;
}

// Called when a member creates their profile. Records the join once per member and stops at the limit.
export async function recordInviteJoin(userId: string): Promise<void> {
  const store = await cookies();
  const code = store.get(INVITE_COOKIE)?.value;
  if (!code || !/^[A-Z2-9]{12}$/.test(code)) return;
  const invite = await inviteUsable(code);
  if (!invite) return;
  await prisma.$transaction(async tx => {
    const bump = await tx.inviteLink.updateMany({ where: { id: invite.id, uses: { lt: invite.maxUses }, revokedAt: null }, data: { uses: { increment: 1 } } });
    if (bump.count === 1) await tx.inviteUse.create({ data: { inviteId: invite.id, userId } });
  }).catch(() => undefined);
}
