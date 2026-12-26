import { fileURLToPath } from 'node:url';

import { chromium, test, type BrowserContext } from '@playwright/test';

// Only Chromium loads an unpacked extension in Playwright, so the tests use the Chrome build.
/** The folder of the built extension. */
export const EXTENSION_PATH = fileURLToPath(
    new URL('../.output/chrome-mv3', import.meta.url)
);

type ExtensionFixtures = {
    context: BrowserContext;
    /** The extension's ID, for its pages, like `chrome-extension://<id>/popup.html`. */
    extensionId: string;
};

/** A Playwright test with the built extension loaded in its browser. */
const extensionTest = test.extend<ExtensionFixtures>({
    // Playwright reads the fixtures that a fixture needs from its pattern, and this one needs none.
    // oxlint-disable-next-line no-empty-pattern
    context: async ({}, use) => {
        const context = await chromium.launchPersistentContext('', {
            channel: 'chromium',
            args: [
                `--disable-extensions-except=${EXTENSION_PATH}`,
                `--load-extension=${EXTENSION_PATH}`,
            ],
        });
        await use(context);
        await context.close();
    },
    extensionId: async ({ context }, use) => {
        const worker =
            context.serviceWorkers()[0] ??
            (await context.waitForEvent('serviceworker'));
        await use(new URL(worker.url()).host);
    },
});

export default extensionTest;
