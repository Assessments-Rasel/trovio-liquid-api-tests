import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: 'https://blockstream.info/liquid/api/',
    extraHTTPHeaders: { Accept: 'application/json' },
  },
  reporter: [['list'], ['html', { open: 'never' }]],
});
