import { test, expect } from '@playwright/test';

// The test server has no ANTHROPIC_API_KEY, so AI features must be hidden.
test.describe('AI helpers without a key', () => {
  test('career coach page is hidden (404)', async ({ page }) => {
    const res = await page.goto('/career-coach');
    expect(res?.status()).toBe(404);
  });

  test('AI endpoints are hidden (404) even for guests', async ({ request }) => {
    expect((await request.post('/api/ai/coach', { data: { mode: 'coach', text: 'hello there', consent: true } })).status()).toBe(404);
    expect((await request.post('/api/ai/search', { data: { text: 'nurses', consent: true } })).status()).toBe(404);
  });

  test('the admin cap endpoint refuses guests (401)', async ({ request }) => {
    expect((await request.post('/api/admin/ai-cap', { data: { capUsd: 5 } })).status()).toBe(401);
  });
});
