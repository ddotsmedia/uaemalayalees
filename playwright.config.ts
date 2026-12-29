import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.PORT || 3000);
const baseURL = process.env.E2E_BASE_URL || `http://localhost:${PORT}`;

// Test-only settings. APP_ENV=test enables the mail stub; never set this in production.
const testEnv = {
  APP_ENV: "test",
  MAIL_STUB: "1",
  SIGNIN_SEND_LIMIT: "50",
  SIGNIN_IP_LIMIT: "500",
  SIGNIN_ATTEMPT_LIMIT: "100",
  NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET || 'local-e2e-secret-only-for-tests-0123456789',
  NEXTAUTH_URL: baseURL,
};

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "tests/e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'mobile-390',
      use: { ...devices['Pixel 5'], viewport: { width: 390, height: 844 } },
    },
    {
      name: 'desktop-1280',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
  ],
  // Start a local server unless a base URL is supplied. Never point this at production.
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: 'npm run build && npm run start',
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 300_000,
        env: { ...(process.env as Record<string, string>), ...testEnv },
      },
});
