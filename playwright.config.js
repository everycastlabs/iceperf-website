import { defineConfig, devices } from '@playwright/test';

const PORT = 4273;
// The same site built with sign-in switched to Better Auth.
const BETTER_AUTH_PORT = 4274;

export default defineConfig({
  testDir: './e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    locale: 'en-GB',
    timezoneId: 'Europe/London',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] }, testIgnore: /better-auth/ },
    // The results tables have their own layout on phones.
    { name: 'phone', use: { ...devices['Pixel 7'] }, grep: /@phone/, testIgnore: /better-auth/ },
    {
      name: 'better-auth',
      use: { ...devices['Desktop Chrome'], baseURL: `http://127.0.0.1:${BETTER_AUTH_PORT}` },
      testMatch: /better-auth/,
    },
  ],
  // The production builds (`yarn build:e2e`). The WorkOS one is served by the
  // same Worker code a deploy ships.
  webServer: [
    {
      command: `yarn wrangler dev --ip 127.0.0.1 --port ${PORT} --local-upstream 127.0.0.1:${PORT}`,
      url: `http://127.0.0.1:${PORT}`,
      reuseExistingServer: false,
    },
    {
      command: `yarn vite preview --outDir dist-better-auth --host 127.0.0.1 --port ${BETTER_AUTH_PORT} --strictPort`,
      url: `http://127.0.0.1:${BETTER_AUTH_PORT}`,
      reuseExistingServer: false,
    },
  ],
});
