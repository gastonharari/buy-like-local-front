import { defineConfig, devices } from '@playwright/test';

// E2E config for the marketing landing page (CI + local).
//
// Mirrors buy-like-local/frontend/playwright.config.ts: workers=1, CI-aware
// retries/reporter, baseURL overridable via E2E_BASE_URL. The `webServer`
// block makes `npm run test:e2e` self-contained — Playwright boots
// `next dev -p 3001` itself and waits for it, both locally and in CI.
// reuseExistingServer keeps a dev server you already have on :3001 locally.
// E2E_PORT moves both the server and the baseURL (e.g. E2E_PORT=3157 when :3001 is taken by
// another checkout — reuseExistingServer would otherwise test that checkout's code).
const PORT = Number(process.env.E2E_PORT ?? 3001);
const MOCK_CRM_PORT = Number(process.env.E2E_MOCK_CRM_PORT ?? 3998);
const MOCK_CRM_INTERNAL_TOKEN = 'e2e-internal-token';

export default defineConfig({
  testDir: './e2e',
  timeout: 30 * 1000,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? [['html', { open: 'never' }], ['list']] : 'list',
  use: {
    baseURL: process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'ui', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    // Stand-in CRM for /track/<token> (e2e/mock-crm.mjs). Started first so the dev server's
    // CRM_API_URL answers. A reused :3001 dev server was started without these env vars, so
    // the CRM-backed tracking tests need a fresh one (E2E_PORT) locally.
    {
      command: 'node e2e/mock-crm.mjs',
      url: `http://localhost:${MOCK_CRM_PORT}/health`,
      reuseExistingServer: !process.env.CI,
      env: { MOCK_CRM_PORT: String(MOCK_CRM_PORT), MOCK_CRM_INTERNAL_TOKEN },
      timeout: 30 * 1000,
    },
    {
      command: `npx next dev -p ${PORT}`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: !process.env.CI,
      env: { CRM_API_URL: `http://localhost:${MOCK_CRM_PORT}`, INTERNAL_API_TOKEN: MOCK_CRM_INTERNAL_TOKEN },
      timeout: 120 * 1000,
    },
  ],
});
