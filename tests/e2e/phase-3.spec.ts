import { test, expect } from '@playwright/test';

test.describe('introductions, mentors and referrals: signed out', () => {
  test('write routes return 401 when signed out', async ({ request }) => {
    expect((await request.post('/api/intros', { data: { viaUserId: 'a', toUserId: 'b', note: 'A warm introduction please.' } })).status()).toBe(401);
    expect((await request.put('/api/mentors', { data: { topics: ['nursing'], capacity: 2, active: true } })).status()).toBe(401);
    expect((await request.post('/api/mentors/x/request', { data: { note: 'Could you guide me in my career?' } })).status()).toBe(401);
    expect((await request.post('/api/referrals', { data: { jobId: 'j', toUserId: 'b', note: 'Could you refer me for this role?' } })).status()).toBe(401);
    expect((await request.patch('/api/mentor-requests/x', { data: { status: 'ACCEPTED' } })).status()).toBe(401);
  });

  test('career pages send visitors to sign-in', async ({ page }) => {
    for (const path of ['/intros', '/mentors', '/referrals']) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/auth\/signin/);
    }
  });

  test('event calendar file is public and returns 404 for an unknown event', async ({ request }) => {
    expect((await request.get('/api/events/none/ics')).status()).toBe(404);
  });
});
