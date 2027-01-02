// New profile fields: photo, about, education, links and tap-to-add skills.
import { test, expect } from '@playwright/test';
import { signIn } from './helpers/auth';

const RUN = Date.now().toString(36);
// A small real PNG; the page converts it to JPEG before upload
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAAAeUlEQVR4nO3PwQkAIBDAsNvATX06v0P4CEKhA6Szzv664YIGtKABLWhACxrQgga0oAEtaEALGtCCBrSgAS1oQAsa0IIGtKABLWhACxrQgga0oAEtaEALGtCCBrSgAS1oQAsa0IIGtKABLWhACxrQgga0oAEtaEALHru5GzDiczfnBgAAAABJRU5ErkJggg==', 'base64');

test('a guest cannot upload a photo', async ({ request }) => {
  expect((await request.put('/api/me/photo', { data: 'x' })).status()).toBe(401);
});

test('create a profile with photo, education, link and suggested skills', async ({ page }, info) => {
  test.setTimeout(120_000);
  await signIn(page, `photo-${info.project.name}-${RUN}@example.test`);
  await page.goto('/onboarding');
  // Retried: the file can be chosen before the page has finished loading its script
  await expect(async () => {
    await page.locator('input[type=file]').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: PNG });
    await expect(page.getByRole('button', { name: 'Remove' })).toBeVisible({ timeout: 2000 });
  }).toPass();
  await page.getByLabel('First name').fill('Photo');
  await page.getByLabel('Second name').fill('Test');
  await page.locator('#ob-bio').fill('Accountant in Dubai.');
  await page.locator('#ob-emirate').selectOption('dubai');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.locator('#ob-school').fill('Kerala University');
  await page.getByLabel('LinkedIn').fill('linkedin.com/in/photo-test');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: '+ Accounting' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page).toHaveURL(/\/profile\//);
  await expect(page.getByText('Kerala University')).toBeVisible();
  await expect(page.getByRole('link', { name: 'linkedin' })).toHaveAttribute('href', 'https://linkedin.com/in/photo-test');
  await expect(page.getByText('Accounting')).toBeVisible();
  const src = await page.locator('img[alt="Photo Test"]').getAttribute('src');
  const photo = await page.request.get(src!);
  expect(photo.status()).toBe(200);
  expect(photo.headers()['content-type']).toBe('image/jpeg');
  // A file that is not a JPEG is refused
  expect((await page.request.put('/api/me/photo', { data: Buffer.alloc(500, 1) })).status()).toBe(400);
});
