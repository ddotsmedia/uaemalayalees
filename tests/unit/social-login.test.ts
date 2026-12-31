import { describe, it, expect, vi, beforeEach } from 'vitest';

const h = vi.hoisted(() => ({
  accounts: [] as Array<{ userId: string; provider: string; providerAccountId: string }>,
  users: [] as Array<{ id: string; email: string; emailVerified: boolean; active: boolean }>,
  seq: 0,
}));

vi.mock('@/lib/email-code', () => ({ normalizeEmail: (v: unknown) => (typeof v === 'string' && v.includes('@') ? v.trim().toLowerCase() : null) }));
vi.mock('@/lib/sanctions', () => ({ liftExpiredSuspensions: async () => undefined }));
vi.mock('@/lib/db', () => ({
  prisma: {
    account: {
      findUnique: async ({ where }: { where: { provider_providerAccountId: { provider: string; providerAccountId: string } } }) => {
        const k = where.provider_providerAccountId;
        return h.accounts.find(a => a.provider === k.provider && a.providerAccountId === k.providerAccountId) ?? null;
      },
      create: async ({ data }: { data: { userId: string; provider: string; providerAccountId: string } }) => {
        h.accounts.push({ userId: data.userId, provider: data.provider, providerAccountId: data.providerAccountId });
        return data;
      },
    },
    user: {
      findUnique: async ({ where }: { where: { id?: string; email?: string } }) =>
        h.users.find(u => (where.id ? u.id === where.id : u.email === where.email)) ?? null,
      create: async ({ data }: { data: { email: string; emailVerified: boolean } }) => {
        const u = { id: `u${++h.seq}`, email: data.email, emailVerified: data.emailVerified, active: true };
        h.users.push(u);
        return u;
      },
      update: async ({ where, data }: { where: { id: string }; data: { emailVerified: boolean } }) => {
        const u = h.users.find(x => x.id === where.id)!;
        u.emailVerified = data.emailVerified;
        return u;
      },
    },
  },
}));

import { linkSocialLogin } from '@/lib/social-login';

const base = { providerAccountId: 'g-123' };

describe('social sign-in linking rules', () => {
  beforeEach(() => {
    h.accounts = [];
    h.users = [];
    h.seq = 0;
  });

  it('refuses a provider login that has no email', async () => {
    const r = await linkSocialLogin({ ...base, provider: 'google', email: null, emailVerified: true });
    expect(r).toEqual({ ok: false, reason: 'no-email' });
    expect(h.users).toHaveLength(0);
  });

  it('creates a verified member and links the provider account for a new verified email', async () => {
    const r = await linkSocialLogin({ ...base, provider: 'google', email: 'New@Example.test', emailVerified: true });
    expect(r.ok).toBe(true);
    expect(h.users[0]).toMatchObject({ email: 'new@example.test', emailVerified: true });
    expect(h.accounts).toEqual([{ userId: h.users[0].id, provider: 'google', providerAccountId: 'g-123' }]);
  });

  it('links an existing member by email only when the provider verified the email', async () => {
    h.users.push({ id: 'u-existing', email: 'a@example.test', emailVerified: true, active: true });
    const r = await linkSocialLogin({ ...base, provider: 'linkedin', email: 'a@example.test', emailVerified: true });
    expect(r).toEqual({ ok: true, userId: 'u-existing' });
    expect(h.accounts).toEqual([{ userId: 'u-existing', provider: 'linkedin', providerAccountId: 'g-123' }]);
  });

  it('asks for the original method when an existing email is not verified by the provider', async () => {
    h.users.push({ id: 'u-existing', email: 'a@example.test', emailVerified: true, active: true });
    const r = await linkSocialLogin({ ...base, provider: 'facebook', email: 'a@example.test', emailVerified: false });
    expect(r).toEqual({ ok: false, reason: 'original-method' });
    expect(h.accounts).toHaveLength(0);
  });

  it('signs in the member already linked to this provider account, even if the email changed', async () => {
    h.users.push({ id: 'u-linked', email: 'old@example.test', emailVerified: true, active: true });
    h.accounts.push({ userId: 'u-linked', provider: 'google', providerAccountId: 'g-123' });
    const r = await linkSocialLogin({ ...base, provider: 'google', email: 'new@example.test', emailVerified: true });
    expect(r).toEqual({ ok: true, userId: 'u-linked' });
    expect(h.accounts).toHaveLength(1);
  });

  it('blocks a suspended member and links nothing', async () => {
    h.users.push({ id: 'u-sus', email: 'a@example.test', emailVerified: true, active: false });
    const r = await linkSocialLogin({ ...base, provider: 'google', email: 'a@example.test', emailVerified: true });
    expect(r).toEqual({ ok: false, reason: 'suspended' });
    expect(h.accounts).toHaveLength(0);
  });

  it('creates an unverified member for a new email from a provider that does not verify it', async () => {
    const r = await linkSocialLogin({ ...base, provider: 'facebook', email: 'fb@example.test', emailVerified: false });
    expect(r.ok).toBe(true);
    expect(h.users[0].emailVerified).toBe(false);
  });
});
