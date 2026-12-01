import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    plugins: [storybookTest()],
    // A failed scan leaves a cache without some dependencies, so a later run finds them late and reloads every test.
    optimizeDeps: { force: true },
    test: {
        name: 'storybook',
        // Storybook's addon turns file writes off unless the config allows them, and a trace is a file.
        api: { allowWrite: Boolean(process.env.CI) },
        browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            // Some stories fail only on CI runners, so CI keeps a trace of each failure to show what happened.
            trace: process.env.CI
                ? { mode: 'retain-on-failure', tracesDir: 'traces' }
                : 'off',
            // WebKit is the Safari engine, so these three cover every browser the extension supports.
            instances: [
                { browser: 'chromium' },
                { browser: 'firefox' },
                { browser: 'webkit' },
            ],
        },
        coverage: {
            // V8 coverage works in Chromium only, so it fails with three browsers.
            provider: 'istanbul',
            // The components are outside this app, so coverage must look outside its root.
            allowExternal: true,
            include: ['../../packages/ui/src/**/*.{ts,tsx}'],
            exclude: ['**/*.test.ts'],
            // CI puts the text file in the job summary.
            reporter: [
                'text',
                'html',
                ['text', { file: 'coverage.txt', maxCols: 0 }],
            ],
        },
    },
});
