// Behaviour tests for every write and admin route: signed out -> 401, wrong user or non-admin -> 403.
// The database and session are mocked; no Postgres or Redis is needed.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const h = vi.hoisted(() => {
  const model = () => ({
    findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), createMany: vi.fn(),
    update: vi.fn(), updateMany: vi.fn(), delete: vi.fn(), deleteMany: vi.fn(), count: vi.fn(), upsert: vi.fn(),
  });
  const prisma = {
    user: model(), post: model(), comment: model(), commentReaction: model(), reaction: model(), connection: model(),
    notification: model(), personalProfile: model(), businessPage: model(), businessTeamMember: model(),
    sponsoredPost: model(), dailyAnalytics: model(), subscriptionTier: model(), report: model(), review: model(),
    verification: model(), postView: model(), follow: model(), auditLog: model(), category: model(), location: model(),
    experience: model(), education: model(), skill: model(), $transaction: vi.fn(async (fn: unknown) => (fn as (p: unknown) => unknown)(prisma)),
  };
  return { prisma, session: { viewer: null as string | null } };
});

vi.mock('@/lib/db', () => ({ prisma: h.prisma }));
vi.mock('@/lib/session', () => ({ getViewerId: async () => h.session.viewer }));
vi.mock('@/lib/redis', () => ({
  checkRateLimit: async () => true,
  get: async () => null,
  setWithExpiry: async () => undefined,
  delete_key: async () => 0,
  ttl: async () => 0,
  increment: async () => 1,
  default: {},
}));

import * as posts from '@/app/api/posts/route';
import * as postItem from '@/app/api/posts/[postId]/route';
import * as postComments from '@/app/api/posts/[postId]/comments/route';
import * as commentItem from '@/app/api/posts/[postId]/comments/[commentId]/route';
import * as postReactions from '@/app/api/posts/[postId]/reactions/route';
import * as commentReactions from '@/app/api/posts/[postId]/comments/[commentId]/reactions/route';
import * as postViews from '@/app/api/posts/[postId]/views/route';
import * as feed from '@/app/api/posts/feed/route';
import * as follow from '@/app/api/follow/route';
import * as connect from '@/app/api/connect/route';
import * as connectItem from '@/app/api/connect/[connectionId]/route';
import * as notifications from '@/app/api/notifications/route';
import * as notificationItem from '@/app/api/notifications/[notificationId]/route';
import * as profiles from '@/app/api/profiles/route';
import * as profileItem from '@/app/api/profiles/[userId]/route';
import * as reviews from '@/app/api/reviews/route';
import * as reports from '@/app/api/reports/route';
import * as businesses from '@/app/api/businesses/route';
import * as ads from '@/app/api/businesses/[businessId]/ads/route';
import * as analytics from '@/app/api/analytics/route';
import * as subscriptions from '@/app/api/subscriptions/route';
import * as tradelicense from '@/app/api/verify/tradelicense/route';
import * as activity from '@/app/api/activity/route';
import * as discover from '@/app/api/discover/suggestions/route';
import * as me from '@/app/api/me/route';
import * as locale from '@/app/api/me/locale/route';
import * as adminCategories from '@/app/api/admin/categories/route';
import * as adminLocations from '@/app/api/admin/locations/route';
import * as adminReviews from '@/app/api/admin/reviews/route';
import * as adminReviewItem from '@/app/api/admin/reviews/[reviewId]/route';
import * as adminReportItem from '@/app/api/admin/reports/[reportId]/route';
import * as stripeWebhook from '@/app/api/webhooks/stripe/route';

type Call = () => Promise<Response>;

function req(method: string, body?: unknown, url = 'http://localhost/api/test'): NextRequest {
  return new NextRequest(url, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
const ctx = <T extends Record<string, string>>(p: T) => ({ params: Promise.resolve(p) });

const OWNER = 'user-owner';
const OTHER = 'user-other';

function asUser(id: string | null, role: 'USER' | 'ADMIN' = 'USER') {
  h.session.viewer = id;
  h.prisma.user.findUnique.mockResolvedValue({ id, role, active: true });
}

beforeEach(() => {
  vi.clearAllMocks();
  h.session.viewer = null;
});

// Write and private-read routes that need a signed-in user
const SIGNED_IN_ROUTES: Array<[string, Call]> = [
  ['POST /api/posts', () => posts.POST(req('POST', { content: 'hi' }))],
  ['PATCH /api/posts/[postId]', () => postItem.PATCH(req('PATCH', { content: 'x' }), ctx({ postId: 'p1' }))],
  ['DELETE /api/posts/[postId]', () => postItem.DELETE(req('DELETE'), ctx({ postId: 'p1' }))],
  ['POST /api/posts/[postId]/comments', () => postComments.POST(req('POST', { content: 'c' }), ctx({ postId: 'p1' }))],
  ['PATCH comment', () => commentItem.PATCH(req('PATCH', { content: 'c' }), ctx({ postId: 'p1', commentId: 'c1' }))],
  ['DELETE comment', () => commentItem.DELETE(req('DELETE'), ctx({ postId: 'p1', commentId: 'c1' }))],
  ['POST post reaction', () => postReactions.POST(req('POST', { type: 'like' }), ctx({ postId: 'p1' }))],
  ['POST comment reaction', () => commentReactions.POST(req('POST', { type: 'like' }), ctx({ postId: 'p1', commentId: 'c1' }))],
  ['POST post view (anonymous allowed)', () => postViews.POST(req('POST'), ctx({ postId: 'missing' }))],
  ['GET post views (author only)', () => postViews.GET(req('GET'), ctx({ postId: 'p1' }))],
  ['GET posts/feed', () => feed.GET(req('GET'))],
  ['POST follow', () => follow.POST(req('POST', { targetId: 'x', targetType: 'personal' }))],
  ['DELETE follow', () => follow.DELETE(req('DELETE'))],
  ['POST connect', () => connect.POST(req('POST', { receiverId: 'x' }))],
  ['GET connect requests', () => connect.GET(req('GET'))],
  ['PATCH connect request', () => connectItem.PATCH(req('PATCH', { action: 'accept' }), ctx({ connectionId: 'c1' }))],
  ['GET notifications', () => notifications.GET(req('GET'))],
  ['PATCH notifications', () => notifications.PATCH(req('PATCH', { action: 'clear_all' }))],
  ['PATCH notification', () => notificationItem.PATCH(req('PATCH', { read: true }), ctx({ notificationId: 'n1' }))],
  ['DELETE notification', () => notificationItem.DELETE(req('DELETE'), ctx({ notificationId: 'n1' }))],
  ['POST profiles (create own)', () => profiles.POST(req('POST', { name: 'Asha' }))],
  ['PATCH profile', () => profileItem.PATCH(req('PATCH', { name: 'Asha' }), ctx({ userId: OWNER }))],
  ['POST review', () => reviews.POST(req('POST', { targetId: 'x', targetType: 'profile', rating: 5, content: 'ok' }))],
  ['POST report', () => reports.POST(req('POST', { targetId: 'x', targetType: 'profile', reason: 'SPAM' }))],
  ['POST business', () => businesses.POST(req('POST', { name: 'Shop', categoryId: 'c1' }))],
  ['GET business ads', () => ads.GET(req('GET'), ctx({ businessId: 'b1' }))],
  ['POST business ad', () => ads.POST(req('POST', { type: 'FEATURED' }), ctx({ businessId: 'b1' }))],
  ['GET analytics', () => analytics.GET(req('GET'))],
  ['POST analytics', () => analytics.POST(req('POST', { date: '2026-01-01' }))],
  ['GET subscription', () => subscriptions.GET()],
  ['POST subscription', () => subscriptions.POST(req('POST', { tier: 'free' }))],
  ['POST trade licence', () => tradelicense.POST(req('POST', { licenseNumber: 'TL-1' }))],
  ['GET activity', () => activity.GET(req('GET'))],
  ['GET discover suggestions', () => discover.GET(req('GET'))],
  ['GET /api/me', () => me.GET()],
  ['PUT /api/me/locale', () => locale.PUT(req('PUT', { locale: 'ml' }))],
];

// Admin-only routes
const ADMIN_ROUTES: Array<[string, Call]> = [
  ['GET admin categories', () => adminCategories.GET()],
  ['POST admin categories', () => adminCategories.POST(req('POST', { slug: 'a', name: 'A', type: 'business' }))],
  ['GET admin locations', () => adminLocations.GET()],
  ['POST admin locations', () => adminLocations.POST(req('POST', { emirate: 'Dubai', city: 'Dubai', area: 'X' }))],
  ['GET admin reviews', () => adminReviews.GET(req('GET'))],
  ['PATCH admin review', () => adminReviewItem.PATCH(req('PATCH', { approved: true }), ctx({ reviewId: 'r1' }))],
  ['PATCH admin report', () => adminReportItem.PATCH(req('PATCH', { status: 'ACTIONED' }), ctx({ reportId: 'rp1' }))],
  ['PATCH trade licence approval', () => tradelicense.PATCH(req('PATCH', { verificationId: 'v1', approved: true }))],
];

describe('signed-out requests get 401', () => {
  it.each(SIGNED_IN_ROUTES)('%s', async (_name, call) => {
    h.session.viewer = null;
    if (_name.startsWith('POST post view')) return; // public by design
    const res = await call();
    expect(res.status).toBe(401);
  });

  it.each(ADMIN_ROUTES)('%s', async (_name, call) => {
    h.session.viewer = null;
    const res = await call();
    expect(res.status).toBe(401);
  });
});

describe('non-admins get 403 on admin routes', () => {
  it.each(ADMIN_ROUTES)('%s', async (_name, call) => {
    asUser(OTHER, 'USER');
    const res = await call();
    expect(res.status).toBe(403);
  });
});

describe('admins pass the admin guard', () => {
  it('admin can list categories', async () => {
    asUser(OWNER, 'ADMIN');
    h.prisma.category.findMany.mockResolvedValue([]);
    const res = await adminCategories.GET();
    expect(res.status).toBe(200);
  });
  it('admin approval uses the session admin id, not a body field', async () => {
    asUser(OWNER, 'ADMIN');
    h.prisma.review.findUnique.mockResolvedValue({ id: 'r1', targetId: 't', targetType: 'profile' });
    h.prisma.review.update.mockResolvedValue({ id: 'r1', author: {} });
    h.prisma.auditLog.create.mockResolvedValue({});
    const res = await adminReviewItem.PATCH(req('PATCH', { approved: true, reviewerId: 'spoofed' }), ctx({ reviewId: 'r1' }));
    expect(res.status).toBe(200);
    expect(h.prisma.review.update.mock.calls[0][0].data.approvedBy).toBe(OWNER);
    expect(h.prisma.auditLog.create.mock.calls[0][0].data.userId).toBe(OWNER);
  });
});

describe('signed-in users cannot act on other people\'s records (403)', () => {
  it('post author check', async () => {
    asUser(OTHER);
    h.prisma.post.findUnique.mockResolvedValue({ id: 'p1', authorId: OWNER, createdAt: new Date() });
    const res = await postItem.PATCH(req('PATCH', { content: 'x' }), ctx({ postId: 'p1' }));
    expect(res.status).toBe(403);
  });
  it('post delete by a non-author non-admin', async () => {
    asUser(OTHER);
    h.prisma.post.findUnique.mockResolvedValue({ id: 'p1', authorId: OWNER });
    const res = await postItem.DELETE(req('DELETE'), ctx({ postId: 'p1' }));
    expect(res.status).toBe(403);
  });
  it('comment edit by a non-author', async () => {
    asUser(OTHER);
    h.prisma.comment.findUnique.mockResolvedValue({ id: 'c1', authorId: OWNER, createdAt: new Date() });
    const res = await commentItem.PATCH(req('PATCH', { content: 'x' }), ctx({ postId: 'p1', commentId: 'c1' }));
    expect(res.status).toBe(403);
  });
  it('comment delete by a non-author non-admin', async () => {
    asUser(OTHER);
    h.prisma.comment.findUnique.mockResolvedValue({ id: 'c1', authorId: OWNER });
    const res = await commentItem.DELETE(req('DELETE'), ctx({ postId: 'p1', commentId: 'c1' }));
    expect(res.status).toBe(403);
  });
  it('only the receiver can accept a connection request', async () => {
    asUser(OTHER);
    h.prisma.connection.findUnique.mockResolvedValue({ id: 'c1', receiverId: OWNER });
    const res = await connectItem.PATCH(req('PATCH', { action: 'accept' }), ctx({ connectionId: 'c1' }));
    expect(res.status).toBe(403);
    expect(h.prisma.connection.update).not.toHaveBeenCalled();
  });
  it('a notification belongs to its recipient only', async () => {
    asUser(OTHER);
    h.prisma.notification.findUnique.mockResolvedValue({ id: 'n1', recipientId: OWNER });
    const res = await notificationItem.DELETE(req('DELETE'), ctx({ notificationId: 'n1' }));
    expect(res.status).toBe(403);
    expect(h.prisma.notification.delete).not.toHaveBeenCalled();
  });
  it('a profile can only be edited by its owner', async () => {
    asUser(OTHER);
    const res = await profileItem.PATCH(req('PATCH', { name: 'Mallory' }), ctx({ userId: OWNER }));
    expect(res.status).toBe(403);
    expect(h.prisma.personalProfile.update).not.toHaveBeenCalled();
  });
  it('analytics for a business you do not manage', async () => {
    asUser(OTHER);
    h.prisma.businessPage.findUnique.mockResolvedValue({ id: 'b1', ownerId: OWNER });
    h.prisma.businessTeamMember.findFirst.mockResolvedValue(null);
    const res = await analytics.POST(req('POST', { date: '2026-01-01', businessId: 'b1' }));
    expect(res.status).toBe(403);
  });
  it('ads for a business you do not manage', async () => {
    asUser(OTHER);
    h.prisma.businessPage.findUnique.mockResolvedValue({ id: 'b1', ownerId: OWNER });
    h.prisma.businessTeamMember.findFirst.mockResolvedValue(null);
    const res = await ads.GET(req('GET'), ctx({ businessId: 'b1' }));
    expect(res.status).toBe(403);
  });
  it('only the author can see who viewed a post', async () => {
    asUser(OTHER);
    h.prisma.post.findUnique.mockResolvedValue({ id: 'p1', authorId: OWNER });
    const res = await postViews.GET(req('GET'), ctx({ postId: 'p1' }));
    expect(res.status).toBe(403);
  });
  it('paid subscription tiers need payment for non-admins (402)', async () => {
    asUser(OTHER);
    const res = await subscriptions.POST(req('POST', { tier: 'premium_personal' }));
    expect(res.status).toBe(402);
  });
  it('reports list is admin-only', async () => {
    asUser(OTHER);
    const res = await reports.GET(req('GET'));
    expect(res.status).toBe(403);
  });
});

describe('Stripe webhook', () => {
  it('returns 503 when the secret is not set', async () => {
    const old = process.env.STRIPE_WEBHOOK_SECRET;
    delete process.env.STRIPE_WEBHOOK_SECRET;
    const res = await stripeWebhook.POST(req('POST', { type: 'x' }));
    expect(res.status).toBe(503);
    if (old !== undefined) process.env.STRIPE_WEBHOOK_SECRET = old;
  });
  it('returns 400 for a bad signature when the secret is set', async () => {
    process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test';
    const res = await stripeWebhook.POST(new NextRequest('http://localhost/api/webhooks/stripe', {
      method: 'POST',
      headers: { 'stripe-signature': 't=1,v1=deadbeef' },
      body: JSON.stringify({ type: 'invoice.payment_succeeded' }),
    }));
    expect(res.status).toBe(400);
    delete process.env.STRIPE_WEBHOOK_SECRET;
  });
});
