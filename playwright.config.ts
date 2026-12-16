import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  retries: 0,
  workers: 1,
  reporter: [['list'], ['html', { outputFolder: 'tests/e2e-report', open: 'never' }]],
  use: {
    channel: 'chrome', // uses the Chrome installed on your Mac, no download needed
    baseURL: process.env.BASE_URL || 'http://127.0.0.1:3100',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
})
