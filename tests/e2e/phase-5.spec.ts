import { test, expect } from '@playwright/test';
import { signIn } from './helpers/auth';

test.describe('admin and owner link: signed out', () => {
  test('admin APIs return 401 when signed out', async ({ request }) => {
    expect((await request.patch('/api/admin/users/x', { data: { active: false } })).status()).toBe(401);
    expect((await request.post('/api/admin/announcements', { data: { title: 'Hello', body: 'Hello there everyone.' } })).status()).toBe(401);
    expect((await request.post('/api/admin/content/post', { data: { id: 'x', action: 'remove' } })).status()).toBe(401);
    expect((await request.get('/api/admin/export/members')).status()).toBe(401);
    expect((await request.get('/api/reports')).status()).toBe(401);
  });

  test('admin pages send visitors to sign-in', async ({ page }) => {
    for (const path of ['/admin', '/admin/members', '/admin/audit', '/admin/settings']) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/auth\/signin/);
    }
  });

  test('the owner link provider is registered', async ({ request }) => {
    const res = await request.get('/api/auth/providers');
    expect(res.status()).toBe(200);
    expect(await res.json()).toHaveProperty('owner-link');
  });

  test('a bad or missing owner token is refused and the address bar is cleaned', async ({ page }) => {
    await page.goto('/auth/owner#t=notatoken');
    await expect(page.getByText('This link is invalid or has expired.')).toBeVisible();
    expect(page.url()).not.toContain('#t=');
  });
});

test.describe('admin APIs: member', () => {
  test('a member gets 403 on admin APIs', async ({ page }) => {
    await signIn(page, `member-${Date.now()}@example.test`);
    expect((await page.request.patch('/api/admin/users/x', { data: { active: false } })).status()).toBe(403);
    expect((await page.request.post('/api/admin/announcements', { data: { title: 'Hello', body: 'Hello there everyone.' } })).status()).toBe(403);
    expect((await page.request.post('/api/admin/content/post', { data: { id: 'x', action: 'remove' } })).status()).toBe(403);
    expect((await page.request.get('/api/admin/export/members')).status()).toBe(403);
  });
});
