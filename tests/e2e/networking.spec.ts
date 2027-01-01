// Sent requests, withdraw, accept, remove and the member invite link.
import { test, expect, type Browser, type Page } from '@playwright/test';
import { signIn } from './helpers/auth';

const RUN = Date.now().toString(36);

async function member(browser: Browser, viewport: { width: number; height: number }, tag: string, name: string) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  await signIn(page, `net-${tag}-${RUN}@example.test`);
  await page.goto('/onboarding');
  await page.getByLabel('Full name').fill(name);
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

test('a group link registers a new person and adds them to the group', async ({ browser }, info) => {
  test.setTimeout(150_000);
  const size = info.project.use.viewport!;
  const owner = await member(browser, size, `g-${info.project.name}`, 'Gopal Test');
  const res = await owner.page.request.post('/api/groups', { data: { name: `Join Test ${info.project.name} ${RUN}`, emirate: 'abu-dhabi' } });
  const group = (await res.json()).data as { id: string; slug: string };

  const context = await browser.newContext({ viewport: size });
  const page = await context.newPage();
  await page.goto(`/join/${group.slug}`);
  await expect(page).toHaveURL(/\/auth\/signin/);
  await signIn(page, `net-j-${info.project.name}-${RUN}@example.test`);
  await page.goto('/onboarding');
  await page.getByLabel('Full name').fill('Jaya Test');
  await page.locator('#ob-emirate').selectOption('abu-dhabi');
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page).toHaveURL(/\/profile\//);
  // Already a member, so joining again through the API reports joined
  const again = await (await page.request.post(`/api/groups/${group.id}/membership`)).json();
  expect(again.data).toEqual({ joined: true });
  await context.close();
  await owner.context.close();
});
