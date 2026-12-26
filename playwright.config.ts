import { defineConfig, devices } from '@playwright/test';

// Tests run against the built site, served by `astro preview`, in Chromium and
// Firefox at a desktop and a phone size.
const PORT = 4399;

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'chromium-phone', use: { ...devices['Pixel 7'] } },
    // Playwright's phone profiles set isMobile, which Firefox does not
    // support, so the Firefox phone project is a narrow desktop window.
    { name: 'firefox-phone', use: { ...devices['Desktop Firefox'], viewport: { width: 390, height: 844 } } },
  ],
  webServer: {
    // --ignore-lock keeps the server in the foreground. When Astro detects that
    // a coding agent is running it (the AI_AGENT environment variable), it
    // starts the preview server in the background and exits, which Playwright
    // takes for a crash.
    command: `npm run build && npx astro preview --port ${PORT} --ignore-lock`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
