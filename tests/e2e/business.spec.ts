// Business directory: create, find, follow, edit, remove.
import { test, expect } from '@playwright/test';
import { signIn } from './helpers/auth';

test('create a business page and find it', async ({ page, request }, info) => {
  expect((await request.post('/api/businesses', { data: {} })).status()).toBe(401);
  expect((await request.patch('/api/businesses/x', { data: {} })).status()).toBe(401);

  await signIn(page, `biz-${info.project.name}-${Date.now().toString(36)}@example.test`);
  await page.goto('/onboarding');
  await page.getByLabel('First name').fill('Anil');
  await page.getByLabel('Second name').fill('Test');
  await page.locator('#ob-emirate').selectOption('dubai');
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page).toHaveURL(/\/profile\//);

  const name = `Test Traders ${info.project.name} ${Date.now()}`;
  await page.goto('/businesses/create');
  await page.getByLabel('Business name').fill(name);
  await page.getByLabel('Category').selectOption('it');
  await page.getByLabel('Emirate').selectOption('Dubai');
  await page.getByRole('button', { name: 'Create business page' }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();

  await page.screenshot({ path: `screenshots/biz-page-${info.project.name}.png`, fullPage: true });
  await page.getByRole('button', { name: 'Follow', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Following' })).toBeVisible();

  await page.goto('/businesses/category/it?emirate=dubai');
  await expect(page.getByRole('link', { name })).toBeVisible();
  await page.goto('/businesses');
  await expect(page.getByRole('heading', { name: 'Professional services' })).toBeVisible();
  expect((await page.request.get('/businesses/category/nothing')).status()).toBe(404);
  await page.goto('/businesses');
  await page.screenshot({ path: `screenshots/biz-directory-${info.project.name}.png`, fullPage: true });
  await page.goto('/');
  await page.screenshot({ path: `screenshots/biz-home-${info.project.name}.png`, fullPage: true });
  await page.goto(`/businesses?q=${encodeURIComponent(name)}&emirate=dubai&category=it`);
  await page.getByRole('link', { name }).click();
  await page.getByRole('link', { name: 'Edit page' }).click();
  await page.getByLabel('Tagline').fill('We test things');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('We test things').first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.getByRole('link', { name: 'Edit page' }).click();
  page.on('dialog', d => void d.accept());
  await page.getByRole('button', { name: 'Remove page' }).click();
  await expect(page).toHaveURL(/\/businesses$/);
  await expect(page.getByRole('link', { name })).toHaveCount(0);
});
