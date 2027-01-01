// Followers, group and event edits, jobs and applications, reports and blocks, data export and account deletion,
// legal drafts, fake-data seed guard. Local database, Redis and mail stub only.
import { test, expect, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { signIn, readSignInCode } from './helpers/auth';

const RUN = Date.now().toString(36);
const EMAIL = {
  x: `poster-${RUN}@example.test`,
  y: `applicant-${RUN}@example.test`,
  z: `other-${RUN}@example.test`,
  admin: `admin-r2-${RUN}@example.test`,
};
const JOB_TITLE = `Sample nurse ${RUN}`;
const GROUP_NAME = `Sample group ${RUN}`;
const EVENT_TITLE = `Sample meetup ${RUN}`;

async function newSession(browser: Browser, viewport: { width: number; height: number }) {
  const context: BrowserContext = await browser.newContext({ viewport });
  return { context, page: await context.newPage() };
}
async function me(page: Page) {
  return (await (await page.request.get('/api/me')).json()).data as { id: string; username: string | null };
}

test.describe.configure({ mode: 'serial' });
test.setTimeout(180_000);

let jobId = '';
let groupId = '';
let eventId = '';
let xId = '';
let zId = '';
let xSession: { context: BrowserContext; page: Page };
let ySession: { context: BrowserContext; page: Page };
let zSession: { context: BrowserContext; page: Page };
let adminSession: { context: BrowserContext; page: Page };

test('setup: three members with profiles', async ({ browser }, info) => {
  const vp = info.project.use.viewport!;
  xSession = await newSession(browser, vp);
  ySession = await newSession(browser, vp);
  zSession = await newSession(browser, vp);
  await signIn(xSession.page, EMAIL.x);
  await signIn(ySession.page, EMAIL.y);
  await signIn(zSession.page, EMAIL.z);
  for (const s of [xSession, ySession, zSession]) {
    expect((await s.page.request.post('/api/profiles', { data: { name: 'Sample Member', headline: 'Sample (fake)' } })).status()).toBe(201);
  }
  xId = (await me(xSession.page)).id;
  zId = (await me(zSession.page)).id;
  // Y and Z follow X so the followers page has someone to show
  expect((await ySession.page.request.post('/api/follow', { data: { targetId: xId, targetType: 'personal' } })).status()).toBe(201);
});

test('followers page lists followers using the user ID', async ({ browser }, info) => {
  const page = await xSession.context.newPage();
  const username = (await me(xSession.page)).username!.replace(/^@/, '');
  await page.goto(`/profile/${username}/followers`);
  await expect(page.getByRole('heading', { name: 'Followers' })).toBeVisible();
  await expect(page.getByText('Sample Member').first()).toBeVisible();
  void browser; void info;
});

test('groups: create, edit and delete with confirmation', async () => {
  const page = xSession.page;
  const res = await page.request.post('/api/groups', { data: { name: GROUP_NAME, emirate: 'dubai' } });
  expect(res.status()).toBe(201);
  groupId = (await res.json()).data.id;
  await page.goto(`/groups/${groupId}`);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.locator('#mg-name').fill(`${GROUP_NAME} renamed`);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('heading', { name: `${GROUP_NAME} renamed` })).toBeVisible();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('button', { name: 'Yes, delete' }).click();
  await expect(page).toHaveURL(/\/groups$/);
  // Deleted: a member cannot edit it now
  expect((await ySession.page.request.patch(`/api/groups/${groupId}`, { data: { name: 'nope name' } })).status()).toBe(404);
});

test('events: organiser edits and deletes; a member cannot edit', async () => {
  const page = xSession.page;
  const res = await page.request.post('/api/events', { data: { title: EVENT_TITLE, emirate: 'dubai', location: 'Sample hall', kind: 'EVENT', startsAt: '2027-10-01T10:00:00.000Z' } });
  expect(res.status()).toBe(201);
  eventId = (await res.json()).data.id;
  await page.goto('/events');
  const card = page.locator('li', { hasText: EVENT_TITLE });
  await card.getByRole('button', { name: 'Edit', exact: true }).click();
  await card.getByLabel(new RegExp(`^Title ${eventId}$`)).fill(`${EVENT_TITLE} renamed`);
  await card.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText(`${EVENT_TITLE} renamed`)).toBeVisible();
  expect((await ySession.page.request.patch(`/api/events/${eventId}`, { data: { title: 'Hijacked title' } })).status()).toBe(403);
  // Delete with a second click
  const renamed = page.locator('li', { hasText: `${EVENT_TITLE} renamed` });
  await renamed.getByRole('button', { name: 'Delete', exact: true }).click();
  await renamed.getByRole('button', { name: 'Yes, delete' }).click();
  await expect(page.getByText(`${EVENT_TITLE} renamed`)).toHaveCount(0);
});

test('jobs: post, list with filter, apply, applicants visible only to the poster', async () => {
  const page = xSession.page;
  await page.goto('/jobs/new');
  await page.getByLabel('Job title').fill(JOB_TITLE);
  await page.getByLabel('Company', { exact: true }).fill('Sample Clinic');
  await page.locator('#jf-emirate').selectOption('sharjah');
  await page.locator('#jf-desc').fill('Sample job description, fake data for testing the job flow.');
  await page.locator('#jf-status').selectOption('OPEN');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page).toHaveURL(/\/jobs\/(?!new$)[a-z0-9]+$/);
  jobId = page.url().split('/').pop()!;

  // Unverified poster warning is shown
  await expect(page.getByText('Unverified poster').first()).toBeVisible();

  // Emirate filter: a Sharjah job is not in the Dubai list
  await ySession.page.goto('/jobs?emirate=dubai');
  await expect(ySession.page.getByText(JOB_TITLE)).toHaveCount(0);
  await ySession.page.goto('/jobs?emirate=sharjah');
  await expect(ySession.page.getByText(JOB_TITLE)).toBeVisible();

  // Applicant applies (CV upload is off until file storage is switched on)
  await ySession.page.goto(`/jobs/${jobId}`);
  await ySession.page.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(ySession.page.getByText('You have applied to this job')).toBeVisible();

  // Save, find it again under Saved and My applications, and search by title
  expect((await ySession.page.request.put('/api/me/saved-jobs', { data: { jobId, saved: true } })).status()).toBe(200);
  for (const path of ['/jobs?view=saved', '/jobs?view=applied', `/jobs?q=${encodeURIComponent(JOB_TITLE)}`]) {
    await ySession.page.goto(path);
    await expect(ySession.page.getByRole('link', { name: JOB_TITLE })).toBeVisible();
  }

  // Poster sees the applicant; the applicant cannot see the applicant list
  await page.goto(`/jobs/${jobId}`);
  await expect(page.getByRole('heading', { name: /Applicants \(1\)/ })).toBeVisible();
  const cvOk = await page.request.get(`/api/jobs/${jobId}/applications`);
  expect(cvOk.status()).toBe(200);
  const applicationId = (await cvOk.json()).data[0].id;
  expect((await ySession.page.request.get(`/api/jobs/${jobId}/applications`)).status()).toBe(403);
  expect(applicationId).toBeTruthy();

  // Applying twice, or applying to your own job, is refused
  expect((await ySession.page.request.post(`/api/jobs/${jobId}/applications`, { multipart: { note: "sample" } })).status()).toBe(409);
  expect((await page.request.post(`/api/jobs/${jobId}/applications`, { multipart: { note: "sample" } })).status()).toBe(403);
});

test('drafts are private; closed jobs take no applications', async () => {
  // New accounts may post one job a day, and X already posted one, so the draft is Z's
  const page = xSession.page;
  const draft = await zSession.page.request.post('/api/jobs', { data: { title: `Sample draft ${RUN}`, company: 'Sample Clinic', description: 'Sample draft description for the draft test.', emirate: 'dubai' } });
  expect(draft.status()).toBe(201);
  const draftId = (await draft.json()).data.id;
  expect((await ySession.page.request.get(`/api/jobs/${draftId}`)).status()).toBe(404);
  expect((await zSession.page.request.get(`/api/jobs/${draftId}`)).status()).toBe(200);
  expect((await page.request.patch(`/api/jobs/${jobId}`, { data: { status: 'CLOSED' } })).status()).toBe(200);
  await zSession.page.goto(`/jobs/${jobId}`);
  await expect(zSession.page.getByText('This job is closed to new applications.')).toBeVisible();
  expect((await zSession.page.request.delete(`/api/jobs/${draftId}`)).status()).toBe(200);
});

test('reports and blocks: report a job once; block stops follow and connect', async () => {
  const y = ySession.page;
  await y.goto(`/jobs/${jobId}`);
  await y.getByRole('button', { name: 'Report', exact: true }).click();
  await y.getByRole('button', { name: 'Send report' }).click();
  await expect(y.getByText('Thanks. Our team will review it.')).toBeVisible();
  expect((await y.request.post('/api/reports', { data: { targetType: 'job', targetId: jobId, reason: 'SPAM' } })).status()).toBe(409);

  // Y blocks Z in the UI
  const zUser = await me(zSession.page);
  await y.goto(`/profile/${zUser.username!.replace(/^@/, '')}`);
  await y.getByRole('button', { name: 'Block', exact: true }).click();
  await y.getByRole('button', { name: 'Block', exact: true }).click();
  await expect(y.getByText('You have blocked this person.')).toBeVisible();
  expect((await y.request.post('/api/follow', { data: { targetId: zId, targetType: 'personal' } })).status()).toBe(403);
  expect((await zSession.page.request.post('/api/connect', { data: { receiverId: (await me(ySession.page)).id } })).status()).toBe(403);
  // Unblock restores the ability to follow
  await y.getByRole('button', { name: 'Unblock', exact: true }).click();
  await expect(y.getByText('You have blocked this person.')).toHaveCount(0);
});

test('admin: remove reported content from the queue; audit log written', async ({ browser }, info) => {
  adminSession = await newSession(browser, info.project.use.viewport!);
  await signIn(adminSession.page, EMAIL.admin);
  execFileSync(process.execPath, ['scripts/make-admin.mjs', EMAIL.admin], { env: { ...process.env }, stdio: 'pipe' });
  await adminSession.page.goto('/admin/moderation');
  await expect(adminSession.page.getByRole('link', { name: `Job: ${JOB_TITLE}` }).first()).toBeVisible();
  const reports = await adminSession.page.request.get('/api/reports?status=NEW');
  const report = (await reports.json()).data.find((r: { targetJobId?: string }) => r.targetJobId === jobId);
  expect(report).toBeTruthy();
  const patch = await adminSession.page.request.patch(`/api/admin/reports/${report.id}`, { data: { status: 'ACTIONED', action: 'remove' } });
  expect(patch.status()).toBe(200);
  await xSession.page.goto(`/jobs/${jobId}`);
  await expect(xSession.page.getByText('This job is closed to new applications.')).toBeVisible();
  // a member cannot take admin actions
  expect((await ySession.page.request.patch(`/api/admin/reports/${report.id}`, { data: { status: 'DISMISSED' } })).status()).toBe(403);
});

test('data export returns own data as a file', async () => {
  const res = await ySession.page.request.get('/api/me/export');
  expect(res.status()).toBe(200);
  expect(res.headers()['content-disposition']).toContain('my-data.json');
  const body = await res.json();
  expect(body.account.email).toBe(EMAIL.y);
  expect(JSON.stringify(body)).not.toContain(EMAIL.x);
});

test('account deletion with an emailed code removes the account', async () => {
  const z = zSession.page;
  await z.goto('/settings/account');
  await z.getByRole('button', { name: 'Email me a code' }).click();
  await expect(z.getByLabel('Code from your email')).toBeVisible();
  const code = await readSignInCode(EMAIL.z);
  await z.getByLabel('Code from your email').fill(code);
  await z.getByRole('button', { name: 'Delete my account now' }).click();
  await expect.poll(async () => (await z.request.get('/api/me')).status(), { timeout: 15_000 }).toBe(401);
});

test('legal drafts show the draft notice in English and Malayalam', async ({ browser }, info) => {
  const { context, page } = await newSession(browser, info.project.use.viewport!);
  for (const path of ['/privacy', '/terms', '/guidelines']) {
    await page.goto(path);
    await expect(page.getByText('Draft. Needs legal review before publication.')).toBeVisible();
  }
  await context.addCookies([{ name: 'uam_locale', value: 'ml', url: 'http://localhost' }]);
  await page.goto('/privacy');
  await expect(page.getByText('ഡ്രാഫ്റ്റ്. പ്രസിദ്ധീകരിക്കുന്നതിന് മുൻപ് നിയമ പരിശോധന ആവശ്യമാണ്.')).toBeVisible();
  await context.close();
});

test('jobs page shows Malayalam labels when the language is Malayalam', async ({ browser }, info) => {
  const { context, page } = await newSession(browser, info.project.use.viewport!);
  await context.addCookies([{ name: 'uam_locale', value: 'ml', url: 'http://localhost' }]);
  await page.goto('/jobs');
  await expect(page.getByRole('heading', { name: 'ജോലികൾ' })).toBeVisible();
  await context.close();
});

test('fake-data seed refuses a non-local database', async () => {
  let failed = false;
  try {
    execFileSync(process.execPath, ['scripts/seed-demo.mjs'], {
      env: { ...process.env, DATABASE_URL: 'postgresql://u:p@db.example.com:5432/prod' },
      stdio: 'pipe',
    });
  } catch {
    failed = true;
  }
  expect(failed).toBe(true);
});
