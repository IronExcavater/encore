// Runs every app in dev mode, and Storybook opens in the browser that WXT starts, not in the default browser.
import { spawnSync } from 'node:child_process';

// The shell finds turbo.cmd on Windows, and pnpm's arguments, like --filter, go on to Turbo.
const command = ['turbo run dev', ...process.argv.slice(2)].join(' ');
const { status } = spawnSync(command, {
    stdio: 'inherit',
    shell: true,
    env: { ...process.env, BROWSER: 'none', OPEN_STORYBOOK: '1' },
});
process.exit(status ?? 1);
