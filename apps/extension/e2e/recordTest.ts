import { cp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { chromium, type Page } from '@playwright/test';

import extensionTest, { EXTENSION_PATH } from './extensionTest';

/** The site that the tests capture. Playwright answers for it, so no request leaves the machine. */
export const SITE = 'https://app.test';

// A menu that jumps 90 px as it fades out, in a page that also routes and has a frame.
const PAGE = `<!doctype html>
<title>App</title>
<style>
    [role='menu'] { position: absolute; left: 405px; top: 80px; transition: opacity 150ms; }
    .closing { left: 495px; opacity: 0; }
</style>
<button onclick="document.querySelector('[role=menu]').className = 'closing'">Move right</button>
<div role="menu"><div role="menuitem">Sort</div></div>
<iframe title="Embed" src="/frame"></iframe>`;

/** A test whose extension may script every site, because Playwright can't answer the browser's permission prompt. */
const recordTest = extensionTest.extend({
    // Playwright reads the fixtures that a fixture needs from its pattern, and this one needs none.
    // oxlint-disable-next-line no-empty-pattern
    context: async ({}, use, testInfo) => {
        const path = testInfo.outputPath('extension');
        await cp(EXTENSION_PATH, path, { recursive: true });
        const file = join(path, 'manifest.json');
        const manifest = JSON.parse(await readFile(file, 'utf8'));
        manifest.host_permissions = ['<all_urls>'];
        await writeFile(file, JSON.stringify(manifest));
        const context = await chromium.launchPersistentContext('', {
            channel: 'chromium',
            args: [
                `--disable-extensions-except=${path}`,
                `--load-extension=${path}`,
            ],
        });
        await context.route(`${SITE}/**`, (route) =>
            route.fulfill({ contentType: 'text/html', body: PAGE })
        );
        await use(context);
        await context.close();
    },
});

export default recordTest;

/** Runs a function in the background, once its worker runs. */
export async function runInWorker<T>(
    page: Page,
    run: () => T | Promise<T>
): Promise<T> {
    const context = page.context();
    const worker =
        context.serviceWorkers()[0] ??
        (await context.waitForEvent('serviceworker'));
    return worker.evaluate(run);
}

/** Presses the shortcut on a page, as far as the background can tell. */
export async function pressShortcut(page: Page): Promise<void> {
    await page.bringToFront();
    await runInWorker(page, () => {
        const { onCommand } = Reflect.get(globalThis, 'chrome').commands;
        onCommand.dispatch('toggle-capture');
    });
}
