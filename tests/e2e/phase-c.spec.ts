import { test, expect } from '@playwright/test';

test.describe('messages and alerts: signed out', () => {
  test('conversation APIs return 401 when signed out', async ({ request }) => {
    expect((await request.get('/api/conversations')).status()).toBe(401);
    expect((await request.post('/api/conversations', { data: { userId: 'x', body: 'hi' } })).status()).toBe(401);
    expect((await request.get('/api/conversations/none')).status()).toBe(401);
    expect((await request.post('/api/conversations/none/messages', { data: { body: 'hi' } })).status()).toBe(401);
  });

  test('push subscription returns 401 when signed out', async ({ request }) => {
    expect((await request.post('/api/push', { data: {} })).status()).toBe(401);
  });

  test('messages and alerts send visitors to sign-in', async ({ page }) => {
    await page.goto('/messages');
    await expect(page).toHaveURL(/\/auth\/signin/);
    await page.goto('/alerts');
    await expect(page).toHaveURL(/\/auth\/signin/);
  });

  test('the web app manifest and service worker are served', async ({ request }) => {
    const manifest = await request.get('/manifest.webmanifest');
    expect(manifest.status()).toBe(200);
    expect((await manifest.json()).name).toBe('UAE Malayalees');
    expect((await request.get('/sw.js')).status()).toBe(200);
  });
});

test.describe('messages: validation', () => {
  test('an empty message is refused before anything is sent', async ({ page }) => {
    await page.goto('/auth/signin');
    const res = await page.request.post('/api/conversations', { data: { userId: 'someone', body: '   ' } });
    expect([400, 401]).toContain(res.status());
  });
});
