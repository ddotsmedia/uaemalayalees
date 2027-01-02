// Onboarding, profile editor, CV, follow/connect, emirate pages, groups, events, RSVP, festival calendar.
import { test, expect, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { signIn } from './helpers/auth';

const RUN = Date.now().toString(36);
const PHONE = '+97150' + String(Date.now()).slice(-7);
const EMAIL = {
  c: `member-c-${RUN}@example.test`,
  d: `member-d-${RUN}@example.test`,
  admin: `admin-c-${RUN}@example.test`,
};

async function session(browser: Browser, viewport: { width: number; height: number }) {
  const context: BrowserContext = await browser.newContext({ viewport });
  return { context, page: await context.newPage() };
}
async function me(page: Page) {
  return (await (await page.request.get('/api/me')).json()).data as { id: string; username: string | null; role: string };
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(120_000);

test('onboarding creates the profile and privacy choices (EN)', async ({ browser }, info) => {
  const c = await session(browser, info.project.use.viewport!);
  await signIn(c.page, EMAIL.c);
  await c.page.goto('/onboarding');
  await c.page.getByLabel('First name').fill('Meera');
  await c.page.getByLabel('Second name').fill('Test');
  await c.page.locator('#ob-emirate').selectOption('dubai');
  await c.page.getByRole('button', { name: 'Next' }).click();
  await c.page.getByLabel('Job title').fill('Nurse');
  await c.page.getByLabel('Company').fill('City Clinic');
  await c.page.getByRole('button', { name: 'Next' }).click();
  await c.page.getByLabel('Skills and languages', { exact: true }).fill('Nursing, Excel, First aid');
  await c.page.getByRole('button', { name: 'Next' }).click();
  await c.page.getByLabel('Who can see your phone number').selectOption('CONNECTIONS');
  await c.page.getByLabel(/Phone number/).fill(PHONE);
  await c.page.getByRole('button', { name: 'Finish' }).click();
  await expect(c.page).toHaveURL(/\/profile\//);
  await expect(c.page.getByRole('heading', { name: 'Meera Test' })).toBeVisible();
  const user = await me(c.page);
  expect(user.username).toBeTruthy();
  await c.context.close();
});

test('profile editor saves fields and enforces privacy on the server', async ({ browser }, info) => {
  const c = await session(browser, info.project.use.viewport!);
  await signIn(c.page, EMAIL.c);
  await c.page.goto('/settings/profile');
  await c.page.getByLabel('About').fill('Senior nurse');
  await c.page.getByRole('button', { name: 'Save changes' }).click();
  await expect(c.page.getByRole('status')).toHaveText('Saved');
  const user = await me(c.page);
  const guest = await browser.newContext({ viewport: info.project.use.viewport! });
  const view = await (await guest.request.get(`/api/profiles/${user.id}`)).json();
  expect(view.data.bio).toBe('Senior nurse');
  expect(view.data.phone).toBeNull();
  expect(JSON.stringify(view)).not.toContain(EMAIL.c);
  await guest.close();
  await c.context.close();
});

// Skipped: CV upload is hidden until file storage is switched on (Leave OFF list).
test.skip('CV: owner uploads a PDF; another member cannot download a connections-only CV', async ({ browser }, info) => {
  const c = await session(browser, info.project.use.viewport!);
  await signIn(c.page, EMAIL.c);
  await c.page.goto('/settings/profile');
  await c.page.getByLabel('Upload CV').setInputFiles({ name: 'cv.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%test\n') });
  await expect(c.page.getByRole('status')).toHaveText('CV saved');
  const user = await me(c.page);
  const d = await session(browser, info.project.use.viewport!);
  await signIn(d.page, EMAIL.d);
  expect((await d.page.request.get(`/api/profiles/${user.id}/cv`)).status()).toBe(403);
  expect((await c.page.request.get(`/api/profiles/${user.id}/cv`)).status()).toBe(200);
  // a non-PDF is refused on the server
  const bad = await c.page.request.post(`/api/profiles/${user.id}/cv`, {
    multipart: { cv: { name: 'cv.pdf', mimeType: 'application/pdf', buffer: Buffer.from('<html></html>') } },
  });
  expect(bad.status()).toBe(400);
  await c.context.close();
  await d.context.close();
});

test('follow and connect buttons on a profile', async ({ browser }, info) => {
  const c = await session(browser, info.project.use.viewport!);
  await signIn(c.page, EMAIL.c);
  const cMe = await me(c.page);
  const d = await session(browser, info.project.use.viewport!);
  await signIn(d.page, EMAIL.d);
  // Following or connecting needs a profile of your own
  expect((await d.page.request.post('/api/profiles', { data: { name: 'Member D' } })).status()).toBe(201);
  await d.page.goto(`/profile/${cMe.username!.replace(/^@/, "")}`);
  await d.page.getByRole('button', { name: 'Follow', exact: true }).click();
  await expect(d.page.getByRole('button', { name: 'Following' })).toBeVisible();
  await d.page.getByRole('button', { name: 'Connect', exact: true }).click();
  await d.page.getByRole('button', { name: 'Send request' }).click();
  await expect(d.page.getByText('Request sent')).toBeVisible();
  await c.context.close();
  await d.context.close();
});

test('emirate pages: known slug renders, unknown slug is 404', async ({ page }) => {
  await page.goto('/emirates/dubai');
  await expect(page.getByRole('heading', { name: 'Dubai' })).toBeVisible();
  expect((await page.goto('/emirates/not-an-emirate'))?.status()).toBe(404);
});

test('groups: create, join and leave', async ({ browser }, info) => {
  const c = await session(browser, info.project.use.viewport!);
  await signIn(c.page, EMAIL.c);
  await c.page.goto('/groups');
  await c.page.locator('#cg-name').fill(`Dubai Nurses ${RUN}`);
  await c.page.locator('#cg-emirate').selectOption('dubai');
  await c.page.getByRole('button', { name: 'Create' }).click();
  await expect(c.page).toHaveURL(/\/groups\//);
  await expect(c.page.getByRole('heading', { name: new RegExp(`Dubai Nurses ${RUN}`) })).toBeVisible();

  const d = await session(browser, info.project.use.viewport!);
  await signIn(d.page, EMAIL.d);
  await d.page.goto(c.page.url());
  await d.page.getByRole('button', { name: 'Join', exact: true }).click();
  await expect(d.page.getByRole('button', { name: 'Leave', exact: true })).toBeVisible();
  await d.page.getByRole('button', { name: 'Leave', exact: true }).click();
  await expect(d.page.getByRole('button', { name: 'Join', exact: true })).toBeVisible();
  await c.context.close();
  await d.context.close();
});

test('events: admin adds a festival, members RSVP, members cannot add festivals', async ({ browser }, info) => {
  const admin = await session(browser, info.project.use.viewport!);
  await signIn(admin.page, EMAIL.admin);
  execFileSync(process.execPath, ['scripts/make-admin.mjs', EMAIL.admin], { env: { ...process.env }, stdio: 'pipe' });
  await admin.page.goto('/events');
  await admin.page.locator('#ce-title').fill(`Onam Festival ${RUN}`);
  await admin.page.locator('#ce-kind').selectOption('FESTIVAL');
  await admin.page.locator('#ce-emirate').selectOption('dubai');
  await admin.page.locator('#ce-location').fill('Dubai Hall');
  await admin.page.locator('#ce-starts').fill('2027-08-30T18:00');
  await Promise.all([
    admin.page.waitForResponse(r => r.url().endsWith('/api/events') && r.request().method() === 'POST' && r.status() === 201),
    admin.page.getByRole('button', { name: 'Create' }).click(),
  ]);
  await admin.page.goto('/calendar');
  await expect(admin.page.getByText(`Onam Festival ${RUN}`).first()).toBeVisible();

  const d = await session(browser, info.project.use.viewport!);
  await signIn(d.page, EMAIL.d);
  await d.page.goto('/events');
  const card = d.page.locator('li', { hasText: `Onam Festival ${RUN}` });
  await card.getByRole('button', { name: 'Going' }).click();
  await expect(card.getByRole('button', { name: 'Going' })).toHaveAttribute('aria-pressed', 'true');
  await card.getByRole('button', { name: 'Going' }).click();
  await expect(card.getByRole('button', { name: 'Going' })).toHaveAttribute('aria-pressed', 'false');

  // Members cannot add festivals, on the server either
  expect((await d.page.request.post('/api/events', {
    data: { title: 'Fake fest', emirate: 'dubai', location: 'Here', kind: 'FESTIVAL', startsAt: '2027-09-01T10:00:00.000Z' },
  })).status()).toBe(403);
  await admin.context.close();
  await d.context.close();
});

test('Malayalam: onboarding and events use the Malayalam labels', async ({ browser }, info) => {
  const c = await session(browser, info.project.use.viewport!);
  // A new account: members who already have a profile are redirected away from onboarding
  await signIn(c.page, `ml-${info.project.name}-${Date.now()}@example.com`);
  await c.page.context().addCookies([{ name: 'uam_locale', value: 'ml', url: 'http://localhost' }]);
  await c.page.goto('/events');
  await expect(c.page.locator('html')).toHaveAttribute('lang', 'ml');
  await expect(c.page.getByRole('heading', { name: 'പരിപാടികൾ' })).toBeVisible();
  await c.page.goto('/onboarding');
  await expect(c.page.getByRole('heading', { name: 'നിങ്ങളുടെ പ്രൊഫൈൽ സജ്ജമാക്കുക' })).toBeVisible();
  await c.context.close();
});
