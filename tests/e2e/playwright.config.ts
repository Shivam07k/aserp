import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: '**/*.spec.ts',
  use: { baseURL: 'http://127.0.0.1:4173', ...devices['Desktop Chrome'] },
  webServer: { command: 'npm --prefix ../.. run dev --workspace=web -- --host 127.0.0.1 --config vite.config.mjs', url: 'http://127.0.0.1:4173', reuseExistingServer: false, timeout: 120_000 }
});
