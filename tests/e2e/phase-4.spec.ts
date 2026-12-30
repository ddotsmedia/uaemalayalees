import { test, expect } from '@playwright/test';

test.describe('intelligence and admin: signed out', () => {
  test('the writing helper is hidden (404) when no AI key is configured', async ({ request }) => {
    const res = await request.post('/api/ai/assist', { data: { kind: 'profile', text: 'I am a nurse in Dubai.' } });
    expect(res.status()).toBe(404);
  });

  test('admin analytics sends visitors to sign-in', async ({ page }) => {
    await page.goto('/admin/analytics');
    await expect(page).toHaveURL(/\/auth\/signin/);
  });

  test('privacy, terms and guidelines state that the drafts are pending legal review', async ({ page }) => {
    for (const path of ['/privacy', '/terms', '/guidelines']) {
      await page.goto(path);
      await expect(page.getByText('legal review pending', { exact: false }).first()).toBeVisible();
    }
  });
});
