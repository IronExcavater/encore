import { defineConfig } from '@playwright/test';

const isCi = process.env['CI'] !== undefined;

// The tests load the Chrome build from .output, which `pnpm test:e2e` builds first.
export default defineConfig({
    testDir: 'e2e',
    testMatch: '**/*.e2e.ts',
    forbidOnly: isCi,
    retries: isCi ? 2 : 0,
    reporter: isCi ? 'github' : 'list',
    use: { trace: 'on-first-retry' },
});
