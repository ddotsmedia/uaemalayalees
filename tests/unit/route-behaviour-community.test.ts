// Behaviour tests for community and CV routes: signed out -> 401, wrong user or non-admin -> 403.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const h = vi.hoisted(() => {
  const model = () => ({
    findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(),
    upsert: vi.fn(), delete: vi.fn(), deleteMany: vi.fn(), count: vi.fn(),
  });
  return {
    prisma: {
      user: model(), group: model(), membership: model(), event: model(), rsvp: model(),
      personalProfile: model(), connection: model(), $transaction: vi.fn(),
    },
    session: { viewer: null as string | null },
  };
});

vi.mock('@/lib/db', () => ({ prisma: h.prisma }));
vi.mock('@/lib/session', () => ({ getViewerId: async () => h.session.viewer }));
vi.mock('@/lib/redis', () => ({
  checkRateLimit: async () => true, get: async () => null, setWithExpiry: async () => undefined,
  delete_key: async () => 0, ttl: async () => 0, increment: async () => 1, default: {},
}));
vi.mock('@/lib/cv-storage', async () => {
  const actual = await vi.importActual<typeof import('@/lib/cv-storage')>('@/lib/cv-storage');
  return { ...actual, storageBackend: () => 'local', getCv: async () => new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]), putCv: async () => undefined };
});

import * as groups from '@/app/api/groups/route';
import * as membership from '@/app/api/groups/[groupId]/membership/route';
import * as events from '@/app/api/events/route';
import * as rsvp from '@/app/api/events/[eventId]/rsvp/route';
import * as cv from '@/app/api/profiles/[userId]/cv/route';

const OWNER = 'user-owner';
const OTHER = 'user-other';

function req(method: string, body?: unknown, url = 'http://localhost/api/test', form?: FormData): NextRequest {
  if (form) return new NextRequest(url, { method, body: form });
  return new NextRequest(url, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
const ctx = <T extends Record<string, string>>(p: T) => ({ params: Promise.resolve(p) });

function asUser(id: string | null, role: 'USER' | 'ADMIN' = 'USER') {
  h.session.viewer = id;
  h.prisma.user.findUnique.mockResolvedValue({ id, role, active: true });
}

const validEvent = {
  title: 'Onam Mela',
  emirate: 'dubai',
  location: 'Dubai Hall',
  startsAt: '2027-08-30T18:00:00.000Z',
};

beforeEach(() => {
  vi.clearAllMocks();
  h.session.viewer = null;
});

describe('community routes: signed out get 401', () => {
  const cases: Array<[string, () => Promise<Response>]> = [
    ['POST group', () => groups.POST(req('POST', { name: 'Kottayam Friends', emirate: 'dubai' }))],
    ['POST join', () => membership.POST(req('POST'), ctx({ groupId: 'g1' }))],
    ['DELETE leave', () => membership.DELETE(req('DELETE'), ctx({ groupId: 'g1' }))],
    ['POST event', () => events.POST(req('POST', validEvent))],
    ['POST rsvp', () => rsvp.POST(req('POST', { status: 'GOING' }), ctx({ eventId: 'e1' }))],
    ['DELETE rsvp', () => rsvp.DELETE(req('DELETE'), ctx({ eventId: 'e1' }))],
    ['POST cv', () => cv.POST(req('POST', undefined, 'http://localhost/cv'), ctx({ userId: OWNER }))],
    ['DELETE cv', () => cv.DELETE(req('DELETE'), ctx({ userId: OWNER }))],
  ];
  it.each(cases)('%s', async (_n, call) => {
    h.session.viewer = null;
    expect((await call()).status).toBe(401);
  });
});

describe('community routes: wrong user or non-admin get 403', () => {
  it('only admins create festivals', async () => {
    asUser(OTHER, 'USER');
    const res = await events.POST(req('POST', { ...validEvent, kind: 'FESTIVAL' }));
    expect(res.status).toBe(403);
    expect(h.prisma.event.create).not.toHaveBeenCalled();
  });
  it('a group event needs a group admin (or site admin)', async () => {
    asUser(OTHER, 'USER');
    h.prisma.membership.findUnique.mockResolvedValue({ role: 'MEMBER' });
    const res = await events.POST(req('POST', { ...validEvent, groupId: 'g1' }));
    expect(res.status).toBe(403);
  });
  it('a group admin can create a group event', async () => {
    asUser(OTHER, 'USER');
    h.prisma.membership.findUnique.mockResolvedValue({ role: 'ADMIN' });
    h.prisma.event.create.mockResolvedValue({ id: 'e1', title: 'x', kind: 'EVENT', emirate: 'dubai', startsAt: new Date() });
    const res = await events.POST(req('POST', { ...validEvent, groupId: 'g1' }));
    expect(res.status).toBe(201);
    expect(h.prisma.event.create.mock.calls[0][0].data.organizerId).toBe(OTHER);
  });
  it('a member cannot upload a CV for someone else', async () => {
    asUser(OTHER);
    const form = new FormData();
    form.append('cv', new File(['%PDF-1.4'], 'cv.pdf', { type: 'application/pdf' }));
    const res = await cv.POST(req('POST', undefined, 'http://localhost/cv', form), ctx({ userId: OWNER }));
    expect(res.status).toBe(403);
  });
  it('a private CV is not downloadable by another member', async () => {
    h.session.viewer = OTHER;
    h.prisma.personalProfile.findUnique.mockResolvedValue({ cvKey: 'cv/abc.pdf', cvFileName: 'cv.pdf', cvVisibility: 'ONLY_ME' });
    h.prisma.connection.findFirst.mockResolvedValue(null);
    const res = await cv.GET(req('GET'), ctx({ userId: OWNER }));
    expect(res.status).toBe(403);
  });
  it('a connection can download a CV visible to connections', async () => {
    h.session.viewer = OTHER;
    h.prisma.personalProfile.findUnique.mockResolvedValue({ cvKey: 'cv/abc.pdf', cvFileName: 'cv.pdf', cvVisibility: 'CONNECTIONS' });
    h.prisma.connection.findFirst.mockResolvedValue({ id: 'c1' });
    const res = await cv.GET(req('GET'), ctx({ userId: OWNER }));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/pdf');
    expect(res.headers.get('cache-control')).toBe('private, no-store');
  });
});

describe('community happy path and rules', () => {
  it('creating a group makes the creator its admin', async () => {
    asUser(OWNER);
    h.prisma.group.create.mockResolvedValue({ id: 'g1', slug: 'x', name: 'Kottayam Friends', emirate: 'dubai' });
    const res = await groups.POST(req('POST', { name: 'Kottayam Friends', emirate: 'dubai' }));
    expect(res.status).toBe(201);
    expect(h.prisma.group.create.mock.calls[0][0].data.memberships.create).toEqual({ userId: OWNER, role: 'ADMIN' });
  });
  it('the last admin cannot leave a group that still has members', async () => {
    asUser(OWNER);
    h.prisma.membership.findUnique.mockResolvedValue({ id: 'm1', role: 'ADMIN' });
    h.prisma.membership.count.mockResolvedValueOnce(1).mockResolvedValueOnce(3);
    const res = await membership.DELETE(req('DELETE'), ctx({ groupId: 'g1' }));
    expect(res.status).toBe(409);
    expect(h.prisma.membership.delete).not.toHaveBeenCalled();
  });
  it('RSVP is one row per person, using the session user', async () => {
    asUser(OWNER);
    h.prisma.event.findUnique.mockResolvedValue({ id: 'e1' });
    h.prisma.rsvp.upsert.mockResolvedValue({ id: 'r1', status: 'INTERESTED' });
    const res = await rsvp.POST(req('POST', { status: 'INTERESTED' }), ctx({ eventId: 'e1' }));
    expect(res.status).toBe(200);
    expect(h.prisma.rsvp.upsert.mock.calls[0][0].where.eventId_userId).toEqual({ eventId: 'e1', userId: OWNER });
  });
});
