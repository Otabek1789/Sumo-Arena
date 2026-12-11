import { defineConfig } from '@playwright/test';

// E2E testlar ishlab turgan saytga qarshi yuradi: avval `npm run dev` (yoki `npm start`), keyin `npm run test:e2e`.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120_000,
  retries: 0,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000',
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] },
  },
});
