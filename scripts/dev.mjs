// Runs every app in dev mode, and Storybook opens in the browser that WXT starts, not in the default browser.
import { spawnSync } from 'node:child_process';

const { status } = spawnSync('turbo run dev', {
    stdio: 'inherit',
    shell: true,
    env: { ...process.env, BROWSER: 'none', OPEN_STORYBOOK: '1' },
});
process.exit(status ?? 1);
