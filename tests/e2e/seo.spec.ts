// Search and AI engines can read the public pages and their structured data.
import { test, expect } from '@playwright/test';

test('robots, sitemap and llms.txt are served', async ({ request }) => {
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toContain('GPTBot');
  expect(robots).toContain('sitemap.xml');
  const map = await (await request.get('/sitemap.xml')).text();
  expect(map).toContain('/emirates/dubai');
  expect(map).toContain('/about');
  expect(await (await request.get('/llms.txt')).text()).toContain('# UAE Malayalees');
});

test('public pages carry canonical links and structured data', async ({ page }) => {
  for (const [path, type] of [['/', 'FAQPage'], ['/about', 'FAQPage'], ['/emirates/dubai', 'BreadcrumbList']]) {
    await page.goto(path);
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
    const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
    const text = blocks.map(b => JSON.stringify(JSON.parse(b))).join();
    expect(text).toContain(type);
    expect(text).toContain('Organization');
  }
});
