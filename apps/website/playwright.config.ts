import { defineConfig, devices } from '@playwright/test';

const isCi = process.env['CI'] !== undefined;
const URL = 'http://localhost:8787';

// The tests run against the built pages and the Worker together, as Cloudflare serves them.
export default defineConfig({
    testDir: 'e2e',
    testMatch: '**/*.e2e.ts',
    forbidOnly: isCi,
    retries: isCi ? 2 : 0,
    reporter: isCi ? 'github' : 'list',
    use: { baseURL: URL, trace: 'on-first-retry' },
    projects: [
        { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
        { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
        { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    ],
    webServer: {
        command: 'pnpm dev:worker',
        url: URL,
        reuseExistingServer: !isCi,
    },
});
