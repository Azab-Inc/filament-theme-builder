import { defineConfig, devices } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { resolve } from 'node:path'

// Compose gateway smoke tests are opt-in (COMPOSE_E2E=1) and run against an
// externally managed stack (COMPOSE_BASE_URL, default http://127.0.0.1:4175).
// Playwright never starts the Compose stacks itself, so the legacy dev servers
// are only launched for the normal `npm run e2e` workflow.
const composeE2e = process.env.COMPOSE_E2E === '1'
const attempt: string = process.env.FTB_BROWSER_ATTEMPT ?? `manual/${randomUUID()}`
if (!/^(?:manual\/[a-f0-9-]{36}|ftb-scoped-[a-f0-9-]{36}\/browser-[a-z0-9-]+-[a-f0-9-]{36})$/.test(attempt)) throw new Error('Invalid browser attempt')

export default defineConfig({
  testDir: './e2e',
  // The demo login/session fixture and the seeded SQLite preview are shared
  // process state; serialize projects so the documented `npm run e2e` command
  // is deterministic without an ad-hoc worker override.
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], [resolve('scripts/browser-timing-reporter.mjs')]],
  outputDir: `test-results/scoped/${attempt}`,
  expect: {
    toHaveScreenshot: {
      animations: 'disabled',
      caret: 'hide',
      threshold: 0.2,
      maxDiffPixelRatio: 0.001,
      timeout: 15_000,
      stylePath: resolve('e2e/support/ftb-033-screenshots.css'),
    },
  },
  use: {
    ...devices['Desktop Chrome'],
    browserName: 'chromium',
    headless: true,
    baseURL: composeE2e ? process.env.COMPOSE_BASE_URL ?? 'http://127.0.0.1:4175' : 'http://127.0.0.1:4173',
    storageState: 'e2e/support/tour-storage-state.json',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  webServer: composeE2e
    ? []
    : [
        {
          command:
            'VITE_DEMO_URL=http://127.0.0.1:4174/demo/admin npm --prefix builder run dev -- --host 127.0.0.1 --port 4173',
          url: 'http://127.0.0.1:4173',
          reuseExistingServer: false,
          timeout: 120_000,
        },
        {
          command:
            'export APP_URL=http://127.0.0.1:4174 FTB_PREVIEW_ALLOWED_ORIGINS=http://127.0.0.1:4173 SESSION_DRIVER=file; php artisan migrate --force && php artisan db:seed --force && php artisan serve --host=127.0.0.1 --port=4174',
          cwd: 'demo',
          url: 'http://127.0.0.1:4174/demo/admin/login',
          reuseExistingServer: false,
          timeout: 120_000,
        },
      ],
})
