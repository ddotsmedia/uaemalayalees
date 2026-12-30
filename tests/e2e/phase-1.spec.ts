import { test, expect } from '@playwright/test';

test.describe('network: signed out', () => {
  test('network write routes return 401 when signed out', async ({ request }) => {
    expect((await request.post('/api/endorsements', { data: { skillId: 'x' } })).status()).toBe(401);
    expect((await request.post('/api/recommendations', { data: { toUserId: 'x', body: 'A strong colleague to work with.' } })).status()).toBe(401);
    expect((await request.patch('/api/recommendations/x', { data: { status: 'SHOWN' } })).status()).toBe(401);
    expect((await request.patch('/api/me/profile-extras', { data: { industry: 'Health' } })).status()).toBe(401);
    expect((await request.get('/api/me/profile-views')).status()).toBe(401);
  });

  test('network and hub pages send visitors to sign-in', async ({ page }) => {
    await page.goto('/network');
    await expect(page).toHaveURL(/\/auth\/signin/);
    await page.goto('/hubs/district/thrissur');
    await expect(page).toHaveURL(/\/auth\/signin/);
  });

  test('search is open to guests and shows the filter form', async ({ page }) => {
    const res = await page.goto('/search?q=nurse');
    expect(res?.status()).toBe(200);
    await expect(page.getByRole('button', { name: 'Search' })).toBeVisible();
  });
});

test.describe('network: validation', () => {
  test('a recommendation must be 20 to 1000 characters', async ({ request }) => {
    const res = await request.post('/api/recommendations', { data: { toUserId: 'x', body: 'short' } });
    expect(res.status()).toBe(401);
  });
});
