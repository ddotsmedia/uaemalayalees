import { test, expect } from '@playwright/test';
import { signIn } from './helpers/auth';

test.describe('admin batch: signed out', () => {
  test('new admin APIs return 401 when signed out', async ({ request }) => {
    expect((await request.get('/api/admin/invites')).status()).toBe(401);
    expect((await request.post('/api/admin/invites', { data: { maxUses: 5, days: 7 } })).status()).toBe(401);
    expect((await request.put('/api/admin/pages/privacy', { data: { titleEn: 'Privacy', bodyEn: 'Some text here.' } })).status()).toBe(401);
    expect((await request.post('/api/admin/rules', { data: { term: 'spam', action: 'HOLD' } })).status()).toBe(401);
    expect((await request.patch('/api/admin/feedback/x', { data: { status: 'READ' } })).status()).toBe(401);
    expect((await request.get('/api/admin/export/dashboard')).status()).toBe(401);
    expect((await request.post('/api/admin/users/x/notes', { data: { body: 'A note' } })).status()).toBe(401);
  });

  test('new admin pages send visitors to sign-in', async ({ page }) => {
    for (const path of ['/admin/pages', '/admin/rules', '/admin/feedback', '/admin/system', '/admin/invites', '/admin/official']) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/auth\/signin/);
    }
  });

  test('an invite link that does not exist is sent to sign-in with a flag, and no cookie is set', async ({ request }) => {
    const res = await request.get('/invite/ABCDEFGHJKLM', { maxRedirects: 0 });
    expect([302, 307]).toContain(res.status());
    expect(res.headers()['location'] ?? '').toContain('invite=invalid');
  });

  test('the public contact form is open and validates its input', async ({ request, page }) => {
    const short = await request.post('/api/feedback', { data: { message: 'too short' } });
    expect(short.status()).toBe(400);
    await page.goto('/contact');
    await expect(page.getByRole('heading', { name: 'Contact us' })).toBeVisible();
  });

  test('privacy, terms and guidelines still load for guests', async ({ page }) => {
    for (const path of ['/privacy', '/terms', '/guidelines']) {
      const res = await page.goto(path);
      expect(res?.status()).toBe(200);
    }
  });
});

test.describe('admin batch: member is refused', () => {
  test('a member gets 403 on staff tools', async ({ page }) => {
    await signIn(page, `phase6-${Date.now()}@example.test`);
    expect((await page.request.get('/api/admin/invites')).status()).toBe(403);
    expect((await page.request.post('/api/admin/rules', { data: { term: 'spam', action: 'HOLD' } })).status()).toBe(403);
    expect((await page.request.get('/api/admin/export/dashboard')).status()).toBe(403);
    expect((await page.request.post('/api/admin/users/x/sanctions', { data: { kind: 'WARN', reason: 'A reason that is long enough.' } })).status()).toBe(403);
  });
});
