import { defineConfig } from '@playwright/test';
import { CI, PATIENCE } from './patience.ts';

export default defineConfig({
  testDir: '.',
  outputDir: '../test-results',
  globalSetup: './setup.ts',
  fullyParallel: true,
  workers: CI ? 2 : 4,
  retries: CI ? 1 : 0,
  timeout: PATIENCE * 5,
  expect: { timeout: PATIENCE },
  reporter: [['list']],
  // Biển chuyển động thì mọi thứ trên nó cũng dập dềnh, mà Playwright chỉ chịu bấm vào phần tử đứng yên.
  use: { channel: 'chromium', actionTimeout: PATIENCE, trace: 'retain-on-failure', locale: 'vi-VN', contextOptions: { reducedMotion: 'reduce' } },
});
