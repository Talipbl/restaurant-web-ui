import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright E2E & Layout Configuration (FED-206)
 * Gerçek tarayıcıda 375px, 800px ve 1280px genişliklerinde dokunmatik hedef ve yatay taşma testleri
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'mobile-375',
      use: {
        viewport: { width: 375, height: 667 },
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
        hasTouch: true,
      },
    },
    {
      name: 'tablet-800',
      use: {
        viewport: { width: 800, height: 1024 },
        hasTouch: true,
      },
    },
    {
      name: 'terminal-1280',
      use: {
        viewport: { width: 1280, height: 800 },
        hasTouch: true,
      },
    },
  ],
  webServer: {
    command: 'npm run dev -- --port 5173',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
