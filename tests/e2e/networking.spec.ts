// Sent requests, withdraw, accept, remove and the member invite link.
import { test, expect, type Browser, type Page } from '@playwright/test';
import { signIn } from './helpers/auth';

const RUN = Date.now().toString(36);

async function member(browser: Browser, viewport: { width: number; height: number }, tag: string, name: string) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  await signIn(page, `net-${tag}-${RUN}@example.test`);
  await page.goto('/onboarding');
  await page.getByLabel('First name').fill(name.split(' ')[0]);
  await page.getByLabel('Second name').fill(name.split(' ').slice(1).join(' ') || 'Test');
  await page.locator('#ob-emirate').selectOption('dubai');
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page).toHaveURL(/\/profile\//);
  return { context, page };
}
const userId = async (page: Page) => (await (await page.request.get('/api/me')).json()).data.id as string;

test('signed-out visitors cannot create invites or remove connections', async ({ request }) => {
  expect((await request.post('/api/me/invite')).status()).toBe(401);
  expect((await request.delete('/api/connect/x')).status()).toBe(401);
});

test('withdraw, remove and invite', async ({ browser }, info) => {
  test.setTimeout(150_000);
  const size = info.project.use.viewport!;
  const a = await member(browser, size, `a-${info.project.name}`, 'Anil Test');
  const b = await member(browser, size, `b-${info.project.name}`, 'Bindu Test');
  const bid = await userId(b.page);

  const first = (await (await a.page.request.post('/api/connect', { data: { receiverId: bid } })).json()).data.id;
  // The receiver cannot delete a pending request (they decline it instead)
  expect((await b.page.request.delete(`/api/connect/${first}`)).status()).toBe(404);
  await a.page.goto('/network?tab=mine');
  await a.page.getByRole('button', { name: 'Withdraw' }).click();
  await expect(a.page.getByRole('heading', { name: /Requests you sent/ })).toHaveCount(0);

  const second = (await (await a.page.request.post('/api/connect', { data: { receiverId: bid } })).json()).data.id;
  expect((await b.page.request.patch(`/api/connect/${second}`, { data: { action: 'accept' } })).status()).toBe(200);
  await a.page.reload();
  await a.page.getByRole('button', { name: 'Remove' }).click();
  await a.page.getByRole('button', { name: 'Tap again to remove' }).click();
  await expect(a.page.getByRole('button', { name: 'Remove' })).toHaveCount(0);

  await a.page.getByRole('button', { name: 'Get my invite link' }).click();
  await expect(a.page.getByText(/\/invite\/[A-Z2-9]{12}/)).toBeVisible();
  await a.context.close();
  await b.context.close();
});

test('people directory: industry tiles, filters and saving', async ({ browser }, info) => {
  test.setTimeout(150_000);
  const size = info.project.use.viewport!;
  const a = await member(browser, size, `d1-${info.project.name}`, 'Deepa Test');
  const b = await member(browser, size, `d2-${info.project.name}`, 'Dileep Test');
  const targetId = await userId(b.page);
  expect((await a.page.request.put('/api/me/saved', { data: { targetId, saved: true } })).status()).toBe(200);
  expect((await a.page.request.put('/api/me/saved', { data: { targetId: 'nobody', saved: true } })).status()).toBe(404);

  await a.page.goto('/network?industry=Healthcare&help=MENTORING&exp=mid&openToWork=1');
  await expect(a.page.getByRole('link', { name: 'Healthcare' })).toBeVisible();
  await expect(a.page.getByText(/\d+ members/)).toBeVisible();
  expect(await a.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await a.context.close();
  await b.context.close();
});

test('connect with a note and see profile strength', async ({ browser }, info) => {
  test.setTimeout(150_000);
  const size = info.project.use.viewport!;
  const a = await member(browser, size, `n1-${info.project.name}`, 'Nisha Test');
  const b = await member(browser, size, `n2-${info.project.name}`, 'Nithin Test');

  await a.page.goto(b.page.url());
  await a.page.getByRole('button', { name: 'Connect', exact: true }).click();
  await a.page.getByLabel('Add a short note (optional)').fill('We met at the Onam event');
  await a.page.getByRole('button', { name: 'Send request' }).click();
  await expect(a.page.getByText('Request sent')).toBeVisible();

  await b.page.goto('/network?tab=mine');
  await expect(b.page.getByText('We met at the Onam event')).toBeVisible();
  await b.page.goto('/network');
  await expect(b.page.getByRole('heading', { name: /Your profile is \d+% complete/ })).toBeVisible();
  await a.context.close();
  await b.context.close();
});
