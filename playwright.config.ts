import { defineConfig, devices } from '@playwright/test';

import { LOCAL_ANON_KEY, LOCAL_SUPABASE_URL } from './e2e/support/local';

/**
 * E2E config. Tests run against a REAL browser and a REAL (local) Supabase:
 * `npx supabase start` boots Postgres + Auth + PostgREST with this repo's
 * migrations applied, so RLS, the create_trip / ensure_trip_days RPCs, and the
 * on-delete-set-null behaviour are all exercised for real. Mocking the backend
 * would hide exactly the class of bug e2e exists to catch.
 *
 * The web server is started on 8091 so it never collides with the dev server a
 * human is likely running on 8090, and is pointed at the local stack via
 * EXPO_PUBLIC_* env vars (process.env wins over the committed .env).
 */
const PORT = 8091;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false, // one shared local database
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'list' : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    video: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npx expo start --web --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      EXPO_PUBLIC_SUPABASE_URL: LOCAL_SUPABASE_URL,
      EXPO_PUBLIC_SUPABASE_KEY: LOCAL_ANON_KEY,
    },
  },
});
