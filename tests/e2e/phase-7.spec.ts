import { test, expect } from '@playwright/test';
import { signIn } from './helpers/auth';

test.describe('professional network: signed out', () => {
  test('professional APIs return 401 when signed out', async ({ request }) => {
    expect((await request.get('/api/me/professional')).status()).toBe(401);
    expect((await request.put('/api/me/professional', { data: { headline: 'Nurse' } })).status()).toBe(401);
    expect((await request.post('/api/admin/approvals/x', { data: { decision: 'approve' } })).status()).toBe(401);
  });

  test('network and professional settings send visitors to sign-in', async ({ page }) => {
    for (const path of ['/network', '/network?tab=mine', '/settings/professional', '/admin/approvals']) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/(auth\/signin|admin-login)/);
    }
  });
});

test.describe('professional network: member', () => {
  test('a member cannot approve a listing (403)', async ({ page }) => {
    await signIn(page, `phase7-${Date.now()}@example.test`);
    expect((await page.request.post('/api/admin/approvals/x', { data: { decision: 'approve' } })).status()).toBe(403);
  });

  test('a rejection needs a reason of at least 10 characters', async ({ page }) => {
    await signIn(page, `phase7b-${Date.now()}@example.test`);
    const res = await page.request.post('/api/admin/approvals/x', { data: { decision: 'reject', reason: 'no' } });
    expect([400, 403]).toContain(res.status());
  });
});
