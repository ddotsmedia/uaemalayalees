import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const h = vi.hoisted(() => ({
  viewer: null as string | null,
  users: new Map<string, { role: string; active: boolean }>(),
  adminCount: 1,
  audit: vi.fn(),
  updates: [] as Array<unknown>,
}));

vi.mock('@/lib/session', () => ({ getViewerId: async () => h.viewer }));
vi.mock('@/lib/db', () => ({
  prisma: {
    user: {
      findUnique: async ({ where }: { where: { id: string } }) => (h.users.has(where.id) ? { id: where.id, ...h.users.get(where.id) } : null),
      count: async () => h.adminCount,
      update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => { h.updates.push(data); return { id: where.id, ...data }; },
    },
    personalProfile: { updateMany: async () => ({ count: 1 }) },
    auditLog: { create: h.audit },
  },
}));
vi.mock('@/lib/admin', () => ({ audit: async () => undefined, assertAdminPage: async () => undefined, featureOn: async () => true }));
vi.mock('@/lib/rate-limit', () => ({ rateLimitRequest: async () => null }));

import { requireAdmin, requireModerator } from '@/lib/api-auth';
import { PATCH } from '@/app/api/admin/users/[userId]/route';

function req(body: unknown) {
  return new NextRequest('http://localhost/api/admin/users/x', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
}
const ctx = (userId: string) => ({ params: Promise.resolve({ userId }) });

describe('moderator and admin access', () => {
  beforeEach(() => { h.users.clear(); h.viewer = null; h.adminCount = 1; h.updates = []; });

  it('signed-out visitors get 401 from both guards', async () => {
    expect((await requireAdmin()).ok).toBe(false);
    const m = await requireModerator();
    expect(m.ok).toBe(false);
    if (!m.ok) expect(m.response.status).toBe(401);
  });

  it('a member gets 403 from both guards', async () => {
    h.viewer = 'u1'; h.users.set('u1', { role: 'USER', active: true });
    const a = await requireAdmin();
    expect(a.ok).toBe(false);
    if (!a.ok) expect(a.response.status).toBe(403);
    const m = await requireModerator();
    expect(m.ok).toBe(false);
    if (!m.ok) expect(m.response.status).toBe(403);
  });

  it('a moderator can use moderation tools but not admin tools', async () => {
    h.viewer = 'm1'; h.users.set('m1', { role: 'MODERATOR', active: true });
    expect((await requireModerator()).ok).toBe(true);
    const a = await requireAdmin();
    expect(a.ok).toBe(false);
    if (!a.ok) expect(a.response.status).toBe(403);
  });

  it('a suspended admin is refused', async () => {
    h.viewer = 'a1'; h.users.set('a1', { role: 'ADMIN', active: false });
    expect((await requireAdmin()).ok).toBe(false);
  });
});

describe('last-admin and self guards on member changes', () => {
  beforeEach(() => { h.users.clear(); h.viewer = 'a1'; h.adminCount = 1; h.updates = []; });

  it('an admin cannot demote themselves', async () => {
    h.users.set('a1', { role: 'ADMIN', active: true });
    const res = await PATCH(req({ role: 'USER' }), ctx('a1'));
    expect(res.status).toBe(400);
    expect(h.updates).toHaveLength(0);
  });

  it('the last active admin cannot be demoted by another admin', async () => {
    h.users.set('a1', { role: 'ADMIN', active: true });
    h.users.set('a2', { role: 'ADMIN', active: true });
    h.adminCount = 1;
    const res = await PATCH(req({ role: 'USER' }), ctx('a2'));
    expect(res.status).toBe(409);
    expect(h.updates).toHaveLength(0);
  });

  it('an admin can be demoted when another active admin exists', async () => {
    h.users.set('a1', { role: 'ADMIN', active: true });
    h.users.set('a2', { role: 'ADMIN', active: true });
    h.adminCount = 2;
    const res = await PATCH(req({ role: 'MODERATOR' }), ctx('a2'));
    expect(res.status).toBe(200);
    expect(h.updates).toEqual([{ role: 'MODERATOR' }]);
  });

  it('a member can be given the moderator role', async () => {
    h.users.set('a1', { role: 'ADMIN', active: true });
    h.users.set('u1', { role: 'USER', active: true });
    const res = await PATCH(req({ role: 'MODERATOR' }), ctx('u1'));
    expect(res.status).toBe(200);
  });
});
