import { defineConfig } from '@playwright/test';

const engines = (process.env.PLAYWRIGHT_ENGINES ?? 'chromium,firefox,webkit').split(',');
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 45_000,
  fullyParallel: true,
  workers: 4,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4173', viewport: { width: 768, height: 900 },
    contextOptions: { reducedMotion: 'reduce' }, trace: 'retain-on-failure',
  },
  projects: engines.map(name => ({
    name,
    use: { browserName: name as 'chromium' | 'firefox' | 'webkit' },
  })),
  webServer: [
    { command: 'npm run build && npm run preview -- --port 4173 --strictPort', url: 'http://localhost:4173' },
    { command: 'npm run dev -- --port 4174 --strictPort', url: 'http://localhost:4174/tests/pixels.html' },
  ],
});
