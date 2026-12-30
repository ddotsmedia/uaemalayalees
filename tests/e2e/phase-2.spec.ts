import { test, expect } from '@playwright/test';

test.describe('feed and conversations: signed out', () => {
  test('stream, save, vote and feed routes return 401 when signed out', async ({ request }) => {
    expect((await request.get('/api/stream')).status()).toBe(401);
    expect((await request.post('/api/posts/x/save')).status()).toBe(401);
    expect((await request.post('/api/polls/x/vote', { data: { optionId: 'y' } })).status()).toBe(401);
    expect((await request.get('/api/posts/feed?sort=latest')).status()).toBe(401);
  });

  test('topic and saved pages send visitors to sign-in', async ({ page }) => {
    await page.goto('/topics/nursing');
    await expect(page).toHaveURL(/\/auth\/signin/);
    await page.goto('/saved');
    await expect(page).toHaveURL(/\/auth\/signin/);
  });
});
