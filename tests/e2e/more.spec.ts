// Help board, private notes, member alerts and event pages.
import { test, expect } from '@playwright/test';
import { signIn } from './helpers/auth';

test('ask for help, save an alert, keep a private note', async ({ page, request }, info) => {
  expect((await request.post('/api/help', { data: {} })).status()).toBe(401);
  expect((await request.put('/api/me/notes', { data: {} })).status()).toBe(401);

  await signIn(page, `more-${info.project.name}-${Date.now().toString(36)}@example.test`);
  await page.goto('/onboarding');
  await page.getByLabel('First name').fill('Meera');
  await page.getByLabel('Second name').fill('Test');
  await page.locator('#ob-emirate').selectOption('dubai');
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page).toHaveURL(/\/profile\//);
  await page.goto('/help');
  const text = `Looking for a referral ${info.project.name} ${Date.now()}`;
  await page.getByLabel('Details').fill(text);
  await page.getByRole('button', { name: 'Post request' }).click();
  await expect(page.locator('li p', { hasText: text })).toBeVisible();

  expect((await page.request.post('/api/me/alerts', { data: { industry: 'Healthcare' } })).status()).toBe(201);
  await page.goto('/network');
  await expect(page.getByRole('link', { name: 'Healthcare' }).first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  expect((await page.request.post('/api/me/work-email', { data: { email: 'someone@gmail.com' } })).status()).toBe(400);
  expect((await page.request.post('/api/events/nothing/checkin', { data: { code: '000000' } })).status()).toBe(404);
});
