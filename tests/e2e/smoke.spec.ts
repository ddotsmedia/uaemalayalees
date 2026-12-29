import { test, expect } from '@playwright/test';

test('health endpoint responds', async ({ request }) => {
  const res = await request.get('/api/health');
  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual({ status: 'ok' });
});

test('unknown page renders the 404 page without horizontal scroll', async ({ page }) => {
  await page.goto('/this-page-does-not-exist');
  await expect(page.locator('body')).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('language toggle switches the page to Malayalam and back', async ({ page }) => {
  await page.goto('/this-page-does-not-exist');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.getByRole('button', { name: /മലയാളം/ }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ml');
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'ഹോം' })).toBeVisible();
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('sign-in providers include the email code provider', async ({ request }) => {
  const res = await request.get('/api/auth/providers');
  expect(res.status()).toBe(200);
  const providers = await res.json();
  expect(providers).toHaveProperty('email-code');
});

test('sign-in page shows the email form', async ({ page }) => {
  await page.goto('/auth/signin');
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Email me a code' })).toBeVisible();
});

test('email code endpoint rejects a malformed email', async ({ request }) => {
  const res = await request.post('/api/auth/email-code', { data: { email: 'not-an-email' } });
  expect(res.status()).toBe(400);
});
