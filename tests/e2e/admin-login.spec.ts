// Admin panel username and password.
import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { signIn } from './helpers/auth';

test('an admin sets a password and signs in with it', async ({ page, request }, info) => {
  expect((await request.post('/api/admin/password', { data: {} })).status()).toBe(401);
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/admin-login/);

  const id = `${info.project.name}-${Date.now().toString(36)}`;
  const email = `adm-${id}@example.test`;
  const username = `adm${Date.now().toString(36)}`;
  const password = `test-only-${id}`;
  await signIn(page, email);
  execFileSync(process.execPath, ['scripts/make-admin.mjs', email], { env: { ...process.env }, stdio: 'pipe' });
  await page.goto('/admin/security');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('New password (12 characters or more)').fill(password);
  await page.getByLabel('Repeat new password').fill(password);
  await page.getByRole('button', { name: 'Save password' }).click();
  await expect(page.getByRole('status')).toContainText('Saved');

  await page.context().clearCookies();
  await page.goto('/admin-login');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password').fill('wrong-password-here');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert').first()).toContainText('not correct');
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await page.goto('/admin/businesses');
  await expect(page.getByRole('heading', { name: 'Businesses' })).toBeVisible();
});
