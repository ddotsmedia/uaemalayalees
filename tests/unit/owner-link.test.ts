import { describe, it, expect, vi, beforeEach } from 'vitest';

const h = vi.hoisted(() => {
  const store = new Map<string, string>();
  return {
    store,
    multi: vi.fn(),
    incr: vi.fn(),
    expire: vi.fn(),
    findUnique: vi.fn(),
    count: vi.fn(),
  };
});

vi.mock('@/lib/redis', () => ({
  default: {
    multi: () => {
      const ops: Array<() => unknown> = [];
      const chain = {
        get: (k: string) => { ops.push(() => [null, h.store.get(k) ?? null]); return chain; },
        del: (k: string) => { ops.push(() => { const had = h.store.delete(k); return [null, had ? 1 : 0]; }); return chain; },
        exec: async () => ops.map(op => op()),
      };
      return chain;
    },
    incr: (...a: unknown[]) => h.incr(...a),
    expire: (...a: unknown[]) => h.expire(...a),
  },
}));
vi.mock('@/lib/db', () => ({ prisma: { user: { findUnique: h.findUnique, count: h.count } } }));

import { consumeOwnerToken, hashOwnerToken, newOwnerToken, ownerKey, ownerAttemptAllowed } from '@/lib/owner-link';
import { wouldRemoveLastAdmin } from '@/lib/admin-guards';

describe('owner link tokens', () => {
  beforeEach(() => { h.store.clear(); h.incr.mockReset(); h.expire.mockReset(); h.expire.mockResolvedValue(1); h.findUnique.mockReset(); h.count.mockReset(); });

  it('makes 64-character hex tokens and stores only their hash', () => {
    const token = newOwnerToken();
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    expect(hashOwnerToken(token)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashOwnerToken(token)).not.toContain(token);
  });

  it('signs in once: the first use returns the admin, reuse returns nothing', async () => {
    const token = newOwnerToken();
    h.store.set(ownerKey(hashOwnerToken(token)), 'admin-1');
    expect(await consumeOwnerToken(token)).toBe('admin-1');
    expect(await consumeOwnerToken(token)).toBeNull();
  });

  it('refuses an expired or unknown token', async () => {
    expect(await consumeOwnerToken(newOwnerToken())).toBeNull();
  });

  it('refuses a malformed token without looking it up', async () => {
    expect(await consumeOwnerToken('not-a-token')).toBeNull();
    expect(await consumeOwnerToken('A'.repeat(64))).toBeNull();
  });

  it('limits sign-in attempts per window', async () => {
    h.incr.mockResolvedValueOnce(1);
    expect(await ownerAttemptAllowed()).toBe(true);
    h.incr.mockResolvedValueOnce(31);
    expect(await ownerAttemptAllowed()).toBe(false);
  });
});

describe('last-admin guard', () => {
  beforeEach(() => { h.findUnique.mockReset(); h.count.mockReset(); });

  it('blocks removing the only active admin', async () => {
    h.findUnique.mockResolvedValueOnce({ role: 'ADMIN', active: true });
    h.count.mockResolvedValueOnce(1);
    expect(await wouldRemoveLastAdmin('a1')).toBe(true);
  });

  it('allows removing an admin when another active admin exists', async () => {
    h.findUnique.mockResolvedValueOnce({ role: 'ADMIN', active: true });
    h.count.mockResolvedValueOnce(2);
    expect(await wouldRemoveLastAdmin('a1')).toBe(false);
  });

  it('does not count members or moderators as admins', async () => {
    h.findUnique.mockResolvedValueOnce({ role: 'MODERATOR', active: true });
    expect(await wouldRemoveLastAdmin('m1')).toBe(false);
    h.findUnique.mockResolvedValueOnce({ role: 'USER', active: true });
    expect(await wouldRemoveLastAdmin('u1')).toBe(false);
  });
});
