import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 3,
  retries: 0,
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:3000',
    channel: 'chrome',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'Desktop 1920px',
      use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 1920, height: 1080 } },
    },
    {
      name: 'Desktop 1440px',
      use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'Laptop 1024px',
      use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 1024, height: 768 } },
    },
    {
      name: 'Tablet 768px',
      use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 768, height: 1024 } },
    },
    {
      name: 'Mobile 430px',
      use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 430, height: 932 } },
    },
    {
      name: 'Mobile 375px',
      use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 375, height: 812 } },
    },
    {
      name: 'Mobile 320px',
      use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 320, height: 640 } },
    },
  ],
});
