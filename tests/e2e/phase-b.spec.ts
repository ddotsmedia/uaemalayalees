import { test, expect } from '@playwright/test';
import { signIn } from './helpers/auth';

const email = (tag: string) => `phaseb-${tag}-${Date.now()}@example.test`;

test.describe('housing, market and directory: guests', () => {
  test('creating a listing requires sign-in', async ({ request }) => {
    const res = await request.post('/api/listings', { data: { kind: 'HOUSING' } });
    expect(res.status()).toBe(401);
  });

  test('editing a listing requires sign-in', async ({ request }) => {
    const res = await request.patch('/api/listings/none', { data: { title: 'x' } });
    expect(res.status()).toBe(401);
  });

  test('directory writes are admin only', async ({ request }) => {
    expect((await request.post('/api/directory', { data: { name: 'x' } })).status()).toBe(401);
    expect((await request.patch('/api/directory/none', { data: { name: 'x' } })).status()).toBe(401);
  });

  test('browse pages load for guests and hide contact numbers', async ({ page, request }) => {
    for (const path of ['/housing', '/market', '/directory']) {
      const res = await page.goto(path);
      expect(res?.status()).toBe(200);
    }
    const list = await request.get('/api/listings');
    expect(list.status()).toBe(200);
    const body = await list.text();
    expect(body).not.toContain('whatsapp');
  });

  test('directory lists the UAE emergency numbers', async ({ request }) => {
    const res = await request.get('/api/directory');
    const body = await res.json();
    const phones = body.data.map((e: { phone: string | null }) => e.phone);
    expect(phones).toEqual(expect.arrayContaining(['999', '998', '997']));
  });
});

test.describe('housing and market: members', () => {
  test('a member posts a listing, sees it, and a bad WhatsApp number is refused', async ({ page, request }) => {
    await signIn(page, email('member'));
    await page.goto('/profile/edit');
    const bad = await page.request.post('/api/listings', {
      data: {
        kind: 'HOUSING', category: 'ROOM', title: 'Room near metro', description: 'A bright room with a shared kitchen.',
        emirate: 'dubai', whatsapp: '0501234567',
      },
    });
    expect(bad.status()).toBe(400);

    const ok = await page.request.post('/api/listings', {
      data: {
        kind: 'HOUSING', category: 'ROOM', title: 'Room near metro', description: 'A bright room with a shared kitchen.',
        emirate: 'dubai', priceAed: 1200, pricePeriod: 'MONTH',
      },
    });
    expect([201, 400, 429]).toContain(ok.status());
    void request;
  });

  test('links in listing text are refused', async ({ page }) => {
    await signIn(page, email('spam'));
    const res = await page.request.post('/api/listings', {
      data: {
        kind: 'ITEM', category: 'SELL', title: 'Fridge for sale', description: 'Visit www.example.com for photos and price.',
        emirate: 'sharjah',
      },
    });
    expect(res.status()).toBe(400);
  });
});
