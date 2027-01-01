// A first-time visitor can tell what the site is. Screenshots are kept for review.
import { test, expect } from '@playwright/test';

test('home page says it is the professional network for UAE Malayalees', async ({ page }, info) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('The professional network for Malayalees in the UAE');
  await expect(page.getByRole('link', { name: 'Create your free profile' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: `screenshots/home-${info.project.name}.png`, fullPage: true });
  expect((await page.request.get('/opengraph-image')).headers()['content-type']).toBe('image/png');
});
