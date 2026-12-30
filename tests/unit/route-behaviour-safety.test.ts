// Behaviour tests for jobs, applications, blocks, reports, group/event edits and account routes.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const h = vi.hoisted(() => {
  const model = () => ({
    findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn(),
    upsert: vi.fn(), delete: vi.fn(), deleteMany: vi.fn(), count: vi.fn(),
  });
  return {
    prisma: {
      user: model(), job: model(), application: model(), personalProfile: model(), block: model(), follow: model(),
      connection: model(), report: model(), post: model(), group: model(), membership: model(), event: model(),
      comment: model(), reaction: model(), rsvp: model(), message: model(), conversation: model(), endorsement: model(), recommendation: model(), profileView: model(),
      $transaction: vi.fn(async (ops: unknown) => (Array.isArray(ops) ? ops : [])),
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
  return { ...actual, storageBackend: () => 'local', getCv: async () => new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]), putCv: async () => undefined, deleteCv: async () => undefined };
});

import * as jobs from '@/app/api/jobs/route';
import * as job from '@/app/api/jobs/[jobId]/route';
import * as applications from '@/app/api/jobs/[jobId]/applications/route';
import * as applicationCv from '@/app/api/applications/[applicationId]/cv/route';
import * as blocks from '@/app/api/blocks/route';
import * as unblock from '@/app/api/blocks/[userId]/route';
import * as reports from '@/app/api/reports/route';
import * as groupItem from '@/app/api/groups/[groupId]/route';
import * as eventItem from '@/app/api/events/[eventId]/route';
import * as exportMe from '@/app/api/me/export/route';
import * as deleteRequest from '@/app/api/me/delete/request/route';
import * as deleteConfirm from '@/app/api/me/delete/confirm/route';

const OWNER = 'user-owner';
const OTHER = 'user-other';

function req(method: string, body?: unknown): NextRequest {
  return new NextRequest('http://localhost/api/test', {
    method,
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
const ctx = <T extends Record<string, string>>(p: T) => ({ params: Promise.resolve(p) });

function asUser(id: string | null, role: 'USER' | 'ADMIN' = 'USER') {
  h.session.viewer = id;
  h.prisma.user.findUnique.mockResolvedValue({ id, role, active: true, createdAt: new Date(0) });
}

const validJob = { title: 'Staff nurse', company: 'City Clinic', description: 'Full time nurse role in a clinic, sample text.', emirate: 'dubai' };

beforeEach(() => {
  vi.clearAllMocks();
  h.session.viewer = null;
});

describe('signed out gets 401', () => {
  const cases: Array<[string, () => Promise<Response>]> = [
    ['POST job', () => jobs.POST(req('POST', validJob))],
    ['PATCH job', () => job.PATCH(req('PATCH', { title: 'x' }), ctx({ jobId: 'j1' }))],
    ['DELETE job', () => job.DELETE(req('DELETE'), ctx({ jobId: 'j1' }))],
    ['POST application', () => applications.POST(req('POST'), ctx({ jobId: 'j1' }))],
    ['GET applicants', () => applications.GET(req('GET'), ctx({ jobId: 'j1' }))],
    ['GET application CV', () => applicationCv.GET(req('GET'), ctx({ applicationId: 'a1' }))],
    ['POST block', () => blocks.POST(req('POST', { userId: OTHER }))],
    ['GET blocks', () => blocks.GET()],
    ['DELETE block', () => unblock.DELETE(req('DELETE'), ctx({ userId: OTHER }))],
    ['PATCH group', () => groupItem.PATCH(req('PATCH', { name: 'x' }), ctx({ groupId: 'g1' }))],
    ['DELETE group', () => groupItem.DELETE(req('DELETE'), ctx({ groupId: 'g1' }))],
    ['PATCH event', () => eventItem.PATCH(req('PATCH', { title: 'x' }), ctx({ eventId: 'e1' }))],
    ['DELETE event', () => eventItem.DELETE(req('DELETE'), ctx({ eventId: 'e1' }))],
    ['GET export', () => exportMe.GET()],
    ['POST delete request', () => deleteRequest.POST()],
    ['POST delete confirm', () => deleteConfirm.POST(req('POST', { code: '123456' }))],
  ];
  it.each(cases)('%s', async (_n, call) => {
    h.session.viewer = null;
    expect((await call()).status).toBe(401);
  });
});

describe('wrong user gets 403', () => {
  it('only the poster can edit a job', async () => {
    asUser(OTHER);
    h.prisma.job.findUnique.mockResolvedValue({ posterId: OWNER });
    expect((await job.PATCH(req('PATCH', { title: 'Hijack' }), ctx({ jobId: 'j1' }))).status).toBe(403);
    expect(h.prisma.job.update).not.toHaveBeenCalled();
  });
  it('only the poster can delete a job', async () => {
    asUser(OTHER);
    h.prisma.job.findUnique.mockResolvedValue({ posterId: OWNER });
    expect((await job.DELETE(req('DELETE'), ctx({ jobId: 'j1' }))).status).toBe(403);
  });
  it('applicants are visible only to the poster', async () => {
    asUser(OTHER);
    h.prisma.job.findUnique.mockResolvedValue({ posterId: OWNER });
    expect((await applications.GET(req('GET'), ctx({ jobId: 'j1' }))).status).toBe(403);
  });
  it('an application CV is visible only to the poster', async () => {
    asUser(OTHER);
    h.prisma.application.findUnique.mockResolvedValue({ cvKey: 'jobcv/a1.pdf', cvFileName: 'cv.pdf', job: { posterId: OWNER } });
    expect((await applicationCv.GET(req('GET'), ctx({ applicationId: 'a1' }))).status).toBe(403);
  });
  it('you cannot apply to your own job', async () => {
    asUser(OWNER);
    h.prisma.job.findUnique.mockResolvedValue({ status: 'OPEN', posterId: OWNER });
    expect((await applications.POST(req('POST'), ctx({ jobId: 'j1' }))).status).toBe(403);
  });
  it('a blocked pair cannot apply', async () => {
    asUser(OTHER);
    h.prisma.job.findUnique.mockResolvedValue({ status: 'OPEN', posterId: OWNER });
    h.prisma.block.findFirst.mockResolvedValue({ id: 'b1' });
    expect((await applications.POST(req('POST'), ctx({ jobId: 'j1' }))).status).toBe(403);
  });
  it('a draft job is hidden from everyone but its poster', async () => {
    asUser(OTHER);
    h.prisma.job.findUnique.mockResolvedValue({ id: 'j1', status: 'DRAFT', posterId: OWNER, title: 't', company: 'c', description: 'd', emirate: 'dubai', area: null, createdAt: new Date(), poster: { personalProfile: null } });
    expect((await job.GET(req('GET'), ctx({ jobId: 'j1' }))).status).toBe(404);
  });
  it('non-admins cannot read the report list', async () => {
    asUser(OTHER);
    expect((await reports.GET(req('GET'))).status).toBe(403);
  });
  it('a group can be edited only by its admins', async () => {
    asUser(OTHER);
    h.prisma.group.findUnique.mockResolvedValue({ id: 'g1' });
    h.prisma.membership.findUnique.mockResolvedValue({ role: 'MEMBER' });
    expect((await groupItem.PATCH(req('PATCH', { name: 'Hijack' }), ctx({ groupId: 'g1' }))).status).toBe(403);
  });
  it('an event can be deleted only by its organiser, a group admin or a site admin', async () => {
    asUser(OTHER);
    h.prisma.event.findUnique.mockResolvedValue({ organizerId: OWNER, groupId: null });
    expect((await eventItem.DELETE(req('DELETE'), ctx({ eventId: 'e1' }))).status).toBe(403);
    expect(h.prisma.event.delete).not.toHaveBeenCalled();
  });
});

describe('rules that are not simple ownership', () => {
  it('posting a job needs a profile first', async () => {
    asUser(OWNER);
    h.prisma.personalProfile.findUnique.mockResolvedValue(null);
    expect((await jobs.POST(req('POST', validJob))).status).toBe(400);
  });
  it('a report cannot target yourself', async () => {
    asUser(OWNER);
    h.prisma.personalProfile.findUnique.mockResolvedValue({ userId: OWNER });
    const res = await reports.POST(req('POST', { targetType: 'profile', targetId: OWNER, reason: 'SPAM' }));
    expect(res.status).toBe(400);
  });
  it('the same person reports the same target once', async () => {
    asUser(OTHER);
    h.prisma.post.findUnique.mockResolvedValue({ authorId: OWNER });
    h.prisma.report.findFirst.mockResolvedValue({ id: 'r0' });
    const res = await reports.POST(req('POST', { targetType: 'post', targetId: 'p1', reason: 'SPAM' }));
    expect(res.status).toBe(409);
  });
  it('a report needs a valid reason', async () => {
    asUser(OTHER);
    const res = await reports.POST(req('POST', { targetType: 'post', targetId: 'p1', reason: 'RUDE' }));
    expect(res.status).toBe(400);
  });
  it('blocking yourself is refused', async () => {
    asUser(OWNER);
    expect((await blocks.POST(req('POST', { userId: OWNER }))).status).toBe(400);
  });
  it('admin accounts cannot delete themselves from the self-service flow', async () => {
    asUser(OWNER, 'ADMIN');
    expect((await deleteRequest.POST()).status).toBe(403);
  });
  it('a wrong deletion code is refused', async () => {
    asUser(OTHER);
    h.prisma.user.findUnique.mockResolvedValue({ id: OTHER, role: 'USER', active: true, email: 'x@example.test' });
    const res = await deleteConfirm.POST(req('POST', { code: '000000' }));
    expect(res.status).toBe(400);
    expect(h.prisma.user.delete).not.toHaveBeenCalled();
  });
  it('the export is the signed-in user\'s own data', async () => {
    asUser(OTHER);
    h.prisma.user.findUnique.mockResolvedValue({ id: OTHER, email: 'x@example.test', phone: null, locale: 'en', createdAt: new Date(), role: 'USER', active: true });
    h.prisma.personalProfile.findUnique.mockResolvedValue(null);
    const res = await exportMe.GET();
    expect(res.status).toBe(200);
    expect(res.headers.get('content-disposition')).toContain('my-data.json');
  });
});
