// Security headers, no cross-origin API access, and hidden posts stay hidden.
import { test, expect } from '@playwright/test';

test('security headers are set and the API is not open to other sites', async ({ request }) => {
  const home = await request.get('/');
  expect(home.headers()['strict-transport-security']).toContain('max-age');
  expect(home.headers()['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(home.headers()['x-powered-by']).toBeUndefined();
  expect((await request.get('/api/health')).headers()['access-control-allow-origin']).toBeUndefined();
});

test('a post the visitor may not see returns not found', async ({ request }) => {
  for (const path of ['/api/posts/nothing', '/api/posts/nothing/comments', '/api/posts/nothing/reactions']) {
    expect((await request.get(path)).status()).toBe(404);
  }
});
