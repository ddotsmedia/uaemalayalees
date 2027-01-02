import { test } from '@playwright/test';

test('temporary: print first screens', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile-390');
  for (const path of ['/', '/businesses']) {
    await page.goto(path);
    const buf = await page.screenshot({ type: 'jpeg', quality: 45, scale: 'css' });
    console.log(`SHOT ${path === '/' ? 'home' : 'biz'} ${buf.toString('base64')}`);
  }
});
