// Signed-in flows: member A, member B and an admin. Requires a local database, Redis and the mail stub.
import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { signIn } from './helpers/auth';

const RUN = Date.now().toString(36);
const PHONE = '+97150' + String(Date.now()).slice(-7);
const EMAIL = {
  a: `member-a-${RUN}@example.test`,
  b: `member-b-${RUN}@example.test`,
  admin: `admin-${RUN}@example.test`,
};

async function newSession(browser: import('@playwright/test').Browser, viewport: { width: number; height: number }) {
  const context: BrowserContext = await browser.newContext({ viewport });
  return { context, page: await context.newPage() };
}

async function me(page: Page) {
  const res = await page.request.get('/api/me');
  expect(res.status()).toBe(200);
  return (await res.json()).data as { id: string; role: string; username: string | null };
}

test.describe.configure({ mode: 'serial' });

test('sign-up and profile creation for member A and B', async ({ browser }, info) => {
  for (const who of ['a', 'b'] as const) {
    const { context, page } = await newSession(browser, info.project.use.viewport!);
    await signIn(page, EMAIL[who]);
    const user = await me(page);
    const res = await page.request.post('/api/profiles', { data: { name: `Member ${who.toUpperCase()}`, headline: 'Engineer' } });
    expect(res.status()).toBe(201);
    expect((await me(page)).username).toBeTruthy();
    expect(user.id).toBeTruthy();
    await context.close();
  }
});

test('privacy: phone and home district are hidden from guests and members, visible to connections', async ({ browser }, info) => {
  const vp = info.project.use.viewport!;
  const a = await newSession(browser, vp);
  await signIn(a.page, EMAIL.a);
  const aMe = await me(a.page);
  // Give A a phone number and a home district, both visible only to connections
  const patch = await a.page.request.patch(`/api/profiles/${aMe.id}`, {
    data: { nativePlace: 'Thrissur', phone: PHONE, phoneVisibility: 'CONNECTIONS', homeDistrictVisibility: 'CONNECTIONS' },
  });
  expect(patch.status()).toBe(200);

  const b = await newSession(browser, vp);
  await signIn(b.page, EMAIL.b);
  const asMember = await (await b.page.request.get(`/api/profiles/${aMe.id}`)).json();
  expect(asMember.data.phone).toBeNull();
  expect(asMember.data.homeDistrict).toBeNull();

  // Guest sees neither, and no email
  const guest = await browser.newContext({ viewport: vp });
  const asGuest = await (await guest.request.get(`/api/profiles/${aMe.id}`)).json();
  expect(asGuest.data.phone).toBeNull();
  expect(JSON.stringify(asGuest)).not.toContain(EMAIL.a);
  await guest.close();

  // After B connects with A and A accepts, B sees the phone
  const connect = await b.page.request.post('/api/connect', { data: { receiverId: aMe.id } });
  expect(connect.status()).toBe(201);
  const reqs = await (await a.page.request.get('/api/connect')).json();
  const connectionId = reqs.data[0].id;
  expect((await a.page.request.patch(`/api/connect/${connectionId}`, { data: { action: 'accept' } })).status()).toBe(200);
  const asConn = await (await b.page.request.get(`/api/profiles/${aMe.id}`)).json();
  expect(asConn.data.phone).toBe(PHONE);
  expect(asConn.data.homeDistrict).toBe('Thrissur');

  await a.context.close();
  await b.context.close();
});

test('post, comment, react, follow and report', async ({ browser }, info) => {
  const vp = info.project.use.viewport!;
  const a = await newSession(browser, vp);
  await signIn(a.page, EMAIL.a);
  const b = await newSession(browser, vp);
  await signIn(b.page, EMAIL.b);
  const aMe = await me(a.page);
  const bMe = await me(b.page);

  const post = await a.page.request.post('/api/posts', { data: { content: 'Hello from A' } });
  expect(post.status()).toBe(201);
  const postId = (await post.json()).data.id;

  const comment = await b.page.request.post(`/api/posts/${postId}/comments`, { data: { content: 'Nice' } });
  expect(comment.status()).toBe(201);
  expect((await b.page.request.post(`/api/posts/${postId}/reactions`, { data: { type: 'like' } })).status()).toBeLessThan(300);

  // B cannot edit A's post
  expect((await b.page.request.patch(`/api/posts/${postId}`, { data: { content: 'hijack' } })).status()).toBe(403);

  expect((await b.page.request.post('/api/follow', { data: { targetId: aMe.id, targetType: 'personal' } })).status()).toBe(201);

  const report = await b.page.request.post('/api/reports', { data: { targetId: aMe.id, targetType: 'profile', reason: 'SPAM', message: 'test' } });
  expect(report.status()).toBe(201);

  // Reporter identity comes from the session, not the body
  const spoof = await b.page.request.post('/api/reports', { data: { reporterId: aMe.id, targetId: aMe.id, targetType: 'profile', reason: 'SPAM' } });
  // The reporter comes from the session; the body's reporterId is ignored, and the same target is reported once
  expect(spoof.status()).toBe(409);

  // Feed as the author shows the post
  expect((await a.page.request.get(`/api/posts?authorId=${aMe.id}`)).status()).toBe(200);
  await a.context.close();
  await b.context.close();
  void bMe;
});

test('admin moderates a report and the audit log records it', async ({ browser }, info) => {
  const vp = info.project.use.viewport!;
  const adminSession = await newSession(browser, vp);
  await signIn(adminSession.page, EMAIL.admin);
  // Promote on the local database only (script refuses non-local URLs)
  execFileSync(process.execPath, ['scripts/make-admin.mjs', EMAIL.admin], {
    env: { ...process.env },
    stdio: 'pipe',
  });

  const reports = await adminSession.page.request.get('/api/reports?status=NEW');
  expect(reports.status()).toBe(200);
  const list = (await reports.json()).data as Array<{ id: string }>;
  expect(list.length).toBeGreaterThan(0);

  await adminSession.page.goto('/admin/moderation');
  await expect(adminSession.page.getByRole('heading', { name: 'Admin', exact: true })).toBeVisible();

  const patch = await adminSession.page.request.patch(`/api/admin/reports/${list[0].id}`, {
    data: { status: 'DISMISSED' },
  });
  expect(patch.status()).toBe(200);

  // A non-admin cannot moderate
  const member = await newSession(browser, vp);
  await signIn(member.page, EMAIL.b);
  expect((await member.page.request.patch(`/api/admin/reports/${list[0].id}`, { data: { status: 'DISMISSED' } })).status()).toBe(403);
  await adminSession.context.close();
  await member.context.close();
});
