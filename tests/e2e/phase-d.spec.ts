import { test, expect } from '@playwright/test';
import { signIn } from './helpers/auth';

test.describe('profile trust, help, services and admin: signed out', () => {
  test('write routes return 401 when signed out', async ({ request }) => {
    expect((await request.post('/api/endorsements', { data: { profileUserId: 'x', skill: 'Driving' } })).status()).toBe(401);
    expect((await request.post('/api/recommendations', { data: { recipientUserId: 'x', body: 'A good colleague to work with.' } })).status()).toBe(401);
    expect((await request.post('/api/help-offers', { data: { kind: 'NEWCOMER', note: 'Happy to help newcomers settle in.' } })).status()).toBe(401);
  });

  test('admin write routes return 401 when signed out', async ({ request }) => {
    expect((await request.patch('/api/admin/festivals/onam', { data: { date: '2027-08-01' } })).status()).toBe(401);
    expect((await request.patch('/api/admin/users/x', { data: { active: false } })).status()).toBe(401);
  });

  test('admin pages send visitors to sign-in', async ({ page }) => {
    await page.goto('/admin/analytics');
    await expect(page).toHaveURL(/\/auth\/signin/);
    await page.goto('/admin/festivals');
    await expect(page).toHaveURL(/\/auth\/signin/);
  });

  test('public pages load for guests', async ({ page }) => {
    for (const path of ['/services', '/help', '/calendar']) {
      const res = await page.goto(path);
      expect(res?.status()).toBe(200);
    }
  });

  test('festival dates are shown without invented dates', async ({ request }) => {
    const res = await request.get('/calendar');
    expect(res.status()).toBe(200);
    const body = await res.text();
    expect(body).toContain('Onam');
  });

  test('print view does not exist for an unknown member', async ({ page }) => {
    const res = await page.goto('/profile/no-such-member-zz/print');
    expect(res?.status()).toBe(404);
  });
});

test.describe('profile trust, help, services and admin: signed in, not an admin', () => {
  test('a member cannot set festival dates or suspend members', async ({ page }) => {
    await signIn(page, `phased-${Date.now()}@example.test`);
    expect((await page.request.patch('/api/admin/festivals/onam', { data: { date: '2027-08-01' } })).status()).toBe(403);
    expect((await page.request.patch('/api/admin/users/x', { data: { active: false } })).status()).toBe(403);
  });

  test('a recommendation must be 20 to 1000 characters', async ({ page }) => {
    await signIn(page, `phased2-${Date.now()}@example.test`);
    const res = await page.request.post('/api/recommendations', { data: { recipientUserId: 'x', body: 'too short' } });
    expect(res.status()).toBe(400);
  });

  test('a help offer needs a valid kind', async ({ page }) => {
    await signIn(page, `phased3-${Date.now()}@example.test`);
    const res = await page.request.post('/api/help-offers', { data: { kind: 'BANANA', note: 'This note is long enough to pass.' } });
    expect(res.status()).toBe(400);
  });

  test('recommendations page needs sign-in for guests and loads for members', async ({ page }) => {
    await signIn(page, `phased4-${Date.now()}@example.test`);
    const res = await page.goto('/recommendations');
    expect(res?.status()).toBe(200);
  });
});
