import { defineConfig } from '@playwright/test';

/**
 * Browser tests on the built app (later phases: they download the real files and measure their pixels).
 * In CI they use Playwright's Chromium; on a Windows PC they reuse the installed Microsoft Edge,
 * so nothing extra needs downloading.
 */
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  fullyParallel: false,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:4174',
    channel: process.env.CI ? undefined : 'msedge',
    acceptDownloads: true,
  },
  webServer: {
    command: 'npm run build && npm run preview -- --port 4174 --strictPort',
    url: 'http://localhost:4174',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
