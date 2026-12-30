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
  // On phones the toggle sits inside the menu, and a language change closes it; reopen when needed
  const openMenuIfNeeded = async () => {
    const menu = page.getByRole('button', { name: /^(Menu|മെനു)$/ });
    const toggle = page.getByRole('button', { name: /English|മലയാളം/ }).first();
    if ((await menu.isVisible()) && !(await toggle.isVisible())) await menu.click();
  };
  await openMenuIfNeeded();
  await page.getByRole('button', { name: /മലയാളം/ }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ml');
  await openMenuIfNeeded();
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

test.describe('signed-out access', () => {
  test('admin pages send signed-out visitors to sign-in', async ({ page }) => {
    await page.goto('/admin/moderation');
    await expect(page).toHaveURL(/\/auth\/signin/);
  });

  test('admin API returns 401 when signed out', async ({ request }) => {
    expect((await request.get('/api/admin/categories')).status()).toBe(401);
    expect((await request.get('/api/reports')).status()).toBe(401);
  });

  test('write routes return 401 when signed out', async ({ request }) => {
    expect((await request.post('/api/posts', { data: { content: 'hi' } })).status()).toBe(401);
    expect((await request.post('/api/follow', { data: { targetId: 'x', targetType: 'personal' } })).status()).toBe(401);
    expect((await request.patch('/api/profiles/someone', { data: { name: 'x' } })).status()).toBe(401);
  });

  test('current-user endpoint returns 401 when signed out', async ({ request }) => {
    expect((await request.get('/api/me')).status()).toBe(401);
  });

  test('Stripe webhook refuses to run without a configured secret', async ({ request }) => {
    const res = await request.post('/api/webhooks/stripe', { data: { type: 'x' } });
    expect(res.status()).toBe(503);
  });
});
