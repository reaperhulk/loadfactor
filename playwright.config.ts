import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  retries: process.env.CI ? 2 : 0,
  maxFailures: process.env.CI ? 0 : 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    // Only release.spec.ts is about the worker. Elsewhere it would download
    // the whole build in the background of every test.
    serviceWorkers: 'block',
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // Sandboxed dev environments ship a system Chromium instead of the
    // Playwright-managed download; point PW_CHROMIUM_PATH at it to reuse it.
    launchOptions: process.env.PW_CHROMIUM_PATH
      ? { executablePath: process.env.PW_CHROMIUM_PATH }
      : {},
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', testMatch: ['ui-audit.spec.ts', 'modern.spec.ts', 'responsive.spec.ts', 'multiplayer.spec.ts', 'density.spec.ts', 'graphics.spec.ts', 'celebrations.spec.ts', 'operations.spec.ts', 'planning-advice.spec.ts', 'shared-plan.spec.ts', 'performance.spec.ts'], grepInvert: /link duel:/, use: { ...devices['Desktop Safari'], launchOptions: {} } },
    { name: 'mobile-webkit', testMatch: ['ui-audit.spec.ts', 'modern.spec.ts', 'operations.spec.ts', 'planning-advice.spec.ts', 'shared-plan.spec.ts', 'performance.spec.ts'], grepInvert: /operations 1440px|planning advice 1440px|shared plan 1440px|capital outlook 1440px|network operations 1440px|commercial choices 1440px|recorded workload (1440|768|1366)px/, use: { ...devices['iPhone 13'], launchOptions: {} } },
  ],
  webServer: {
    command: process.env.PW_PREBUILT ? 'npm run preview' : 'npm run build && npm run preview',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
