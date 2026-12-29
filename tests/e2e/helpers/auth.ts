import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import Redis from 'ioredis';

// Test-only: reads the sign-in code written by the mail stub (APP_ENV=test, MAIL_STUB=1).
export async function readSignInCode(email: string): Promise<string> {
  const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', { lazyConnect: true, maxRetriesPerRequest: 2 });
  try {
    await redis.connect();
    for (let i = 0; i < 20; i++) {
      const raw = await redis.get(`mailstub:${email}`);
      if (raw) {
        const match = (JSON.parse(raw) as { text: string }).text.match(/code is (\d{6})/);
        if (match) return match[1];
      }
      await new Promise(r => setTimeout(r, 250));
    }
    throw new Error(`No sign-in code captured for ${email}`);
  } finally {
    redis.disconnect();
  }
}

// Signs in through the real UI: email -> code from the stub -> signed in.
export async function signIn(page: Page, email: string): Promise<void> {
  await page.goto('/auth/signin');
  await page.getByLabel('Email').fill(email);
  await page.getByRole("button", { name: "Email me a code" }).click();
  await expect(page.getByLabel("6-digit code")).toBeVisible();
  await page.getByLabel('6-digit code').fill(await readSignInCode(email));
  await page.getByRole('button', { name: 'Sign in' }).click();
  // Poll the URL: waitForURL can hang when the client-side redirect has already happened.
  await expect.poll(() => new URL(page.url()).pathname, { timeout: 15_000 }).not.toMatch(/^\/auth\/signin/);
}
