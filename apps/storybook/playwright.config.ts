import { defineConfig, devices } from '@playwright/test';

const isCi = process.env['CI'] !== undefined;
const URL = 'http://localhost:6007';

// The tests run the recorder on the static build, where a fade runs as in a browser tab.
export default defineConfig({
    testDir: 'e2e',
    testMatch: '**/*.e2e.ts',
    forbidOnly: isCi,
    retries: isCi ? 2 : 0,
    reporter: isCi ? 'github' : 'list',
    use: { baseURL: URL, trace: 'on-first-retry' },
    // The layout test reads Chromium's own counters, and the first milestone is checked in Chromium.
    projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
    webServer: {
        command:
            'pnpm exec vite preview --outDir storybook-static --port 6007 --strictPort',
        url: URL,
        reuseExistingServer: !isCi,
    },
});
