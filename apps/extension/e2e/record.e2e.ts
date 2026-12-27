import { expect, type Page } from '@playwright/test';

import { findFindings } from '@encore/capture/changes';

import type { CaptureState } from '@/storage/capture';

import recordTest, { pressShortcut, runInWorker, SITE } from './recordTest';

function readState(page: Page): Promise<CaptureState | undefined> {
    return runInWorker(page, async () => {
        const { storage } = Reflect.get(globalThis, 'chrome');
        return (await storage.session.get('capture')).capture;
    });
}

function readActiveTab(page: Page): Promise<unknown> {
    return runInWorker(page, async () => {
        const { tabs } = Reflect.get(globalThis, 'chrome');
        const [tab] = await tabs.query({ active: true });
        return tab;
    });
}

function readBadge(page: Page): Promise<string> {
    return runInWorker(page, () =>
        Reflect.get(globalThis, 'chrome').action.getBadgeText({})
    );
}

async function startCapture(page: Page): Promise<void> {
    await page.goto(SITE);
    await pressShortcut(page);
    await expect.poll(() => readBadge(page)).toBe('REC');
}

recordTest('the shortcut records a menu that jumps', async ({ page }) => {
    await startCapture(page);
    await page.getByRole('button', { name: 'Move right' }).click();
    await expect(page.getByRole('menu')).toHaveCSS('opacity', '0');
    await pressShortcut(page);
    await expect.poll(() => readBadge(page)).toBe('');

    const session = (await readState(page))?.sessions[0];
    expect(session && findFindings(session)).toMatchObject([
        { kind: 'moved-while-closing', edge: 'left', from: 405, to: 495 },
    ]);
});

recordTest(
    'a second capture with the shortcut keeps the first',
    async ({ page }) => {
        for (const count of [1, 2]) {
            await startCapture(page);
            await pressShortcut(page);
            await expect
                .poll(async () => (await readState(page))?.sessions.length)
                .toBe(count);
        }
    }
);

recordTest(
    'Record in the panel captures the tab in front',
    async ({ context, page, extensionId }) => {
        const panel = await context.newPage();
        await panel.goto(`chrome-extension://${extensionId}/panel.html`);
        await page.goto(SITE);
        await page.bringToFront();
        await expect(
            panel.getByRole('button', { name: 'Record', exact: true })
        ).toBeEnabled();
        // The site stays in front, as it does beside a real panel, and a tab in the back takes no pointer.
        await panel
            .getByRole('button', { name: 'Record', exact: true })
            .dispatchEvent('click');
        await expect.poll(() => readBadge(page)).toBe('REC');
        await page.getByRole('button', { name: 'Move right' }).click();
        await panel
            .getByRole('button', { name: 'Stop' })
            .dispatchEvent('click');

        await expect(
            panel.getByRole('heading', { name: /^Capture 1/ })
        ).toBeVisible();
    }
);

// Starts a pick from the panel, with the site in front as it is beside a real panel.
async function startPick(page: Page, extensionId: string): Promise<Page> {
    const panel = await page.context().newPage();
    await panel.goto(`chrome-extension://${extensionId}/panel.html`);
    await page.goto(SITE);
    await page.bringToFront();
    const pick = panel.getByRole('button', { name: 'Pick and record' });
    await expect(pick).toBeEnabled();
    await pick.dispatchEvent('click');
    await expect
        .poll(async () => (await readState(page))?.status)
        .toBe('picking');
    return panel;
}

recordTest(
    'a click picks an element, and the page never gets it',
    async ({ page, extensionId }) => {
        await startPick(page, extensionId);
        await page.getByRole('button', { name: 'Move right' }).click();
        await expect.poll(() => readBadge(page)).toBe('REC');
        await expect(page.getByRole('menu')).toHaveCSS('opacity', '1');

        await page.getByRole('button', { name: 'Move right' }).click();
        await expect(page.getByRole('menu')).toHaveCSS('opacity', '0');
        await pressShortcut(page);
        await expect.poll(() => readBadge(page)).toBe('');
        expect((await readState(page))?.sessions[0]?.targets[0]).toEqual({
            identifier: 'button',
            reason: 'picked',
        });
    }
);

recordTest(
    'a pick outlines the element under the pointer',
    async ({ page, extensionId }) => {
        await startPick(page, extensionId);
        await page.getByRole('menu').hover();
        await expect(page.locator('encore-outlines')).toHaveCount(1);
        await page.keyboard.press('Escape');

        await expect(page.locator('encore-outlines')).toHaveCount(0);
        await expect
            .poll(async () => (await readState(page))?.status)
            .toBe('idle');
        await page.getByRole('button', { name: 'Move right' }).click();
        await expect(page.getByRole('menu')).toHaveCSS('opacity', '0');
    }
);

recordTest(
    'Cancel in the panel gives the page its clicks back',
    async ({ page, extensionId }) => {
        const panel = await startPick(page, extensionId);
        await panel
            .getByRole('button', { name: 'Cancel' })
            .dispatchEvent('click');
        await expect
            .poll(async () => (await readState(page))?.status)
            .toBe('idle');
        await page.getByRole('button', { name: 'Move right' }).click();

        await expect(page.getByRole('menu')).toHaveCSS('opacity', '0');
    }
);

recordTest(
    'Capture again brings the captured tab to the front',
    async ({ context, page, extensionId }) => {
        await startCapture(page);
        await pressShortcut(page);
        await expect.poll(() => readBadge(page)).toBe('');
        const panel = await context.newPage();
        await panel.goto(`chrome-extension://${extensionId}/panel.html`);
        await panel.getByRole('button', { name: 'Capture again' }).click();

        await expect.poll(() => readBadge(page)).toBe('REC');
        expect(await readActiveTab(page)).toMatchObject({ url: `${SITE}/` });
    }
);

recordTest(
    'an unsupported page is forgotten once the tab shows another one',
    async ({ page }) => {
        await page.goto('about:blank');
        await pressShortcut(page);
        await expect.poll(() => readBadge(page)).toBe('!');
        await page.goto(SITE);

        await expect.poll(() => readBadge(page)).toBe('');
    }
);

const STAYS: [string, (page: Page) => Promise<void>][] = [
    [
        'a new route',
        (page) => page.evaluate(() => history.pushState(null, '', '/settings')),
    ],
    [
        'a new hash',
        (page) =>
            page.evaluate(() => {
                location.hash = 'details';
            }),
    ],
    [
        'a frame that loads',
        async (page) => {
            const loaded = page.waitForResponse(/frame\?2/);
            await page.getByTitle('Embed').evaluate((frame) => {
                frame.setAttribute('src', '/frame?2');
            });
            await loaded;
        },
    ],
];

for (const [name, change] of STAYS) {
    recordTest(`a capture goes on after ${name}`, async ({ page }) => {
        await startCapture(page);
        await change(page);
        await page.getByRole('button', { name: 'Move right' }).click();
        await expect(page.getByRole('menu')).toHaveCSS('opacity', '0');
        await pressShortcut(page);

        await expect
            .poll(async () => (await readState(page))?.sessions.length)
            .toBe(1);
        expect((await readState(page))?.error).toBeNull();
    });
}

recordTest('a reload ends the capture and says so', async ({ page }) => {
    await startCapture(page);
    await page.reload();

    await expect.poll(() => readBadge(page)).toBe('!');
    expect(await readState(page)).toMatchObject({
        status: 'idle',
        error: { code: 'capture_lost' },
    });
});

recordTest('a slow navigation ends the capture', async ({ page }) => {
    await startCapture(page);
    await page.route(`${SITE}/slow`, async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        await route.fulfill({ contentType: 'text/html', body: 'Slow' });
    });
    await page.goto(`${SITE}/slow`);

    await expect.poll(() => readBadge(page)).toBe('!');
});

recordTest('a closed tab ends the capture', async ({ context, page }) => {
    const other = await context.newPage();
    await startCapture(page);
    await page.close();

    await expect.poll(() => readBadge(other)).toBe('!');
});

const UNSUPPORTED: [string, { contentType: string; body: string } | null][] = [
    ['a PDF', { contentType: 'application/pdf', body: '%PDF-1.4\n%%EOF' }],
    [
        'an SVG image',
        {
            contentType: 'image/svg+xml',
            body: '<svg xmlns="http://www.w3.org/2000/svg"/>',
        },
    ],
    ['a site that is down', null],
];

for (const [name, answer] of UNSUPPORTED) {
    recordTest(`says that it can't capture ${name}`, async ({ page }) => {
        await page.route(`${SITE}/file`, (route) =>
            answer === null ? route.abort() : route.fulfill(answer)
        );
        await page.goto(`${SITE}/file`).catch(() => undefined);
        // A failed load still brings an error page, and a page that loads after the shortcut clears the error.
        await expect
            .poll(() => readActiveTab(page))
            .toMatchObject({ status: 'complete', url: `${SITE}/file` });
        await pressShortcut(page);

        await expect
            .poll(async () => (await readState(page))?.error?.code)
            .toBe('unsupported_page');
    });
}
