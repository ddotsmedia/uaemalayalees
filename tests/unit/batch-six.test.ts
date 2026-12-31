import { describe, it, expect, vi, beforeEach } from 'vitest';

const h = vi.hoisted(() => ({
  invite: null as null | { id: string; maxUses: number; uses: number; expiresAt: Date; revokedAt: Date | null },
  updateCount: 1,
  inviteUseCreate: vi.fn(),
  cookie: undefined as undefined | string,
  viewer: null as string | null,
  user: null as null | { role: string; active: boolean },
  expiredSanction: null as null | { id: string },
  txCalls: 0,
}));

vi.mock('next/headers', () => ({ cookies: async () => ({ get: (k: string) => (k === 'uam_invite' && h.cookie ? { value: h.cookie } : undefined) }) }));
vi.mock('@/lib/session', () => ({ getViewerId: async () => h.viewer }));
vi.mock('@/lib/db', () => ({
  prisma: {
    inviteLink: { findUnique: async () => h.invite, updateMany: async () => ({ count: h.updateCount }) },
    inviteUse: { create: h.inviteUseCreate },
    user: { findUnique: async () => h.user, update: vi.fn(async () => ({})) },
    userSanction: { findFirst: async () => h.expiredSanction, updateMany: vi.fn() },
    $transaction: async (fn: unknown) => { h.txCalls++; return typeof fn === 'function' ? (fn as (t: unknown) => unknown)({ inviteLink: { updateMany: async () => ({ count: h.updateCount }) }, inviteUse: { create: h.inviteUseCreate } }) : fn; },
  },
}));

import { inviteUsable, recordInviteJoin, newInviteCode } from '@/lib/invites';
import { roleAllows, requirePermission } from '@/lib/permissions';
import { liftExpiredSuspensions } from '@/lib/sanctions';

const future = () => new Date(Date.now() + 86400000);
const past = () => new Date(Date.now() - 1000);

describe('invite links', () => {
  beforeEach(() => { h.invite = null; h.updateCount = 1; h.cookie = undefined; h.inviteUseCreate.mockReset(); h.txCalls = 0; });

  it('makes 12-character codes from a readable alphabet', () => {
    const code = newInviteCode();
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{12}$/);
  });

  it('refuses an expired invite', async () => {
    h.invite = { id: 'i1', maxUses: 5, uses: 0, expiresAt: past(), revokedAt: null };
    expect(await inviteUsable('ABCDEFGHJKLM')).toBeNull();
  });

  it('refuses a revoked invite', async () => {
    h.invite = { id: 'i1', maxUses: 5, uses: 0, expiresAt: future(), revokedAt: new Date() };
    expect(await inviteUsable('ABCDEFGHJKLM')).toBeNull();
  });

  it('refuses an invite at its use limit', async () => {
    h.invite = { id: 'i1', maxUses: 2, uses: 2, expiresAt: future(), revokedAt: null };
    expect(await inviteUsable('ABCDEFGHJKLM')).toBeNull();
  });

  it('accepts an open invite below its limit', async () => {
    h.invite = { id: 'i1', maxUses: 2, uses: 1, expiresAt: future(), revokedAt: null };
    expect(await inviteUsable('ABCDEFGHJKLM')).not.toBeNull();
  });

  it('records a join once, only when a valid cookie is present', async () => {
    await recordInviteJoin('u1');
    expect(h.txCalls).toBe(0);
    h.cookie = 'ABCDEFGHJKLM';
    h.invite = { id: 'i1', maxUses: 2, uses: 1, expiresAt: future(), revokedAt: null };
    await recordInviteJoin('u1');
    expect(h.txCalls).toBe(1);
    expect(h.inviteUseCreate).toHaveBeenCalledTimes(1);
  });

  it('does not record a join past the limit (the conditional increment fails)', async () => {
    h.cookie = 'ABCDEFGHJKLM';
    h.invite = { id: 'i1', maxUses: 2, uses: 1, expiresAt: future(), revokedAt: null };
    h.updateCount = 0;
    await recordInviteJoin('u1');
    expect(h.inviteUseCreate).not.toHaveBeenCalled();
  });
});

describe('permissions by role', () => {
  it('lets moderators moderate and care for members, but not suspend, export or change settings', () => {
    expect(roleAllows('MODERATOR', 'content:remove')).toBe(true);
    expect(roleAllows('MODERATOR', 'member:warn')).toBe(true);
    expect(roleAllows('MODERATOR', 'member:suspend')).toBe(false);
    expect(roleAllows('MODERATOR', 'export')).toBe(false);
    expect(roleAllows('MODERATOR', 'settings')).toBe(false);
  });

  it('gives admins every permission and members none', () => {
    expect(roleAllows('ADMIN', 'member:role')).toBe(true);
    expect(roleAllows('ADMIN', 'audit')).toBe(true);
    expect(roleAllows('USER', 'member:view')).toBe(false);
    expect(roleAllows(null, 'member:view')).toBe(false);
  });

  it('answers 401 for a visitor and 403 for a moderator asking for suspension', async () => {
    h.viewer = null;
    const none = await requirePermission('member:suspend');
    expect(none.ok).toBe(false);
    if (!none.ok) expect(none.response.status).toBe(401);
    h.viewer = 'm1';
    h.user = { role: 'MODERATOR', active: true };
    const mod = await requirePermission('member:suspend');
    expect(mod.ok).toBe(false);
    if (!mod.ok) expect(mod.response.status).toBe(403);
  });
});

describe('timed suspensions', () => {
  beforeEach(() => { h.txCalls = 0; });
  it('lifts a suspension whose end time has passed', async () => {
    h.expiredSanction = { id: 's1' };
    await expect(liftExpiredSuspensions('u1')).resolves.toBeUndefined();
    expect(h.txCalls).toBe(1);
  });

  it('does nothing when no suspension has ended', async () => {
    h.expiredSanction = null;
    await liftExpiredSuspensions('u1');
    expect(h.txCalls).toBe(0);
  });
});
