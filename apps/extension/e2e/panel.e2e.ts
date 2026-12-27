import { expect, type Page } from '@playwright/test';
import type { browser } from 'wxt/browser';

import { closingMenuSession } from '@encore/capture/fixtures';

import extensionTest from './extensionTest';
import { seedCapture } from './seedCapture';

// An extension page has the chrome global, but the e2e files have no type for it.
declare const chrome: typeof browser;

// The panel opens on the last capture: the broken menu of #217, 12 frames that start at +0 ms.
async function openCapture(page: Page, extensionId: string) {
    await page.goto(`chrome-extension://${extensionId}/panel.html`);
    await seedCapture(page, {
        status: 'idle',
        tabId: 1,
        host: 'localhost:6006',
        sessions: [closingMenuSession({ fixed: false })],
        error: null,
    });
    await expect(page.getByText('Frame 1 / 12 · +0 ms')).toBeVisible();
}

extensionTest(
    'the panel offers to record when there is no capture',
    async ({ page, extensionId }) => {
        await page.goto(`chrome-extension://${extensionId}/panel.html`);

        await expect(
            page.getByRole('button', { name: 'Record', exact: true })
        ).toBeVisible();
    }
);

extensionTest(
    'the panel steps to the next change',
    async ({ page, extensionId }) => {
        await openCapture(page, extensionId);
        await page.getByRole('button', { name: 'Next change' }).click();

        await expect(page.getByRole('slider', { name: 'Frame' })).toHaveValue(
            '3'
        );
        await expect(page.getByText('Frame 4 / 12 · +48 ms')).toBeVisible();
    }
);

extensionTest(
    'the panel shows how far the menu moved in a frame',
    async ({ page, extensionId }) => {
        await openCapture(page, extensionId);
        await page.getByRole('button', { name: 'Next change' }).click();

        const menu = page.getByRole('listitem', { name: 'Column menu' });
        await expect(menu.getByText('+12.9')).toBeVisible();
    }
);

extensionTest(
    'a finding moves the timeline to its frame',
    async ({ page, extensionId }) => {
        await openCapture(page, extensionId);
        await page
            .getByRole('list', { name: 'Findings' })
            .getByRole('button')
            .click();

        await expect(page.getByText('Frame 4 / 12 · +48 ms')).toBeVisible();
    }
);

extensionTest(
    'the arrow keys step through frames',
    async ({ page, extensionId }) => {
        await openCapture(page, extensionId);
        await page.getByRole('slider', { name: 'Frame' }).focus();
        await page.keyboard.press('ArrowRight');

        await expect(page.getByText('Frame 2 / 12 · +16 ms')).toBeVisible();
    }
);

extensionTest(
    'Shift and an arrow key step to the next change',
    async ({ page, extensionId }) => {
        await openCapture(page, extensionId);
        await page.getByRole('button', { name: 'Next frame' }).focus();
        await page.keyboard.press('Shift+ArrowRight');

        await expect(page.getByText('Frame 4 / 12 · +48 ms')).toBeVisible();
    }
);

extensionTest(
    'the Events tab lists the pointer events in order',
    async ({ page, extensionId }) => {
        await openCapture(page, extensionId);
        await page.getByRole('tab', { name: 'Events' }).click();

        await expect(
            page.getByRole('tabpanel', { name: 'Events' }).getByRole('listitem')
        ).toHaveText([
            '+0 ms · Pointer down on Album options',
            '+0 ms · Pointer up on Album options',
            '+32 ms · Pointer down on Move right',
            '+32 ms · Pointer up on Move right',
        ]);
    }
);

extensionTest(
    'a renamed target keeps its new name',
    async ({ page, extensionId }) => {
        await openCapture(page, extensionId);
        await page.getByRole('button', { name: 'Rename Column menu' }).click();
        await page.getByRole('textbox', { name: 'Name' }).fill('Sort menu');
        await page.getByRole('button', { name: 'Save' }).click();
        await page.reload();

        await expect(
            page.getByRole('button', { name: 'Rename Sort menu' })
        ).toBeVisible();
    }
);

extensionTest(
    'the Encore link in the panel goes back to the inspector',
    async ({ page, extensionId }) => {
        await openCapture(page, extensionId);
        await page.getByRole('link', { name: 'Settings' }).click();
        await expect(
            page.getByRole('heading', { name: 'Settings' })
        ).toBeVisible();
        await page.getByRole('link', { name: 'Encore' }).click();

        await expect(page.getByText('Frame 1 / 12 · +0 ms')).toBeVisible();
    }
);

// Another extension page stands in for the page's script, which keeps its outlines only while a panel holds its port.
extensionTest(
    'closing the panel releases the outlines of the page',
    async ({ context, page, extensionId }) => {
        await openCapture(page, extensionId);
        await page.getByRole('switch', { name: 'Show outlines' }).click();
        const script = await context.newPage();
        await script.goto(`chrome-extension://${extensionId}/popup.html`);
        await script.evaluate(() => {
            const port = chrome.runtime.connect({ name: 'outlines' });
            port.onDisconnect.addListener(() => {
                document.title = 'Released';
            });
        });
        // A step in the panel gives the port time to reach it.
        await page.getByRole('button', { name: 'Next frame' }).click();
        await expect(page.getByText('Frame 2 / 12 · +16 ms')).toBeVisible();
        await expect(script).not.toHaveTitle('Released');

        await page.close();

        await expect(script).toHaveTitle('Released');
    }
);

extensionTest(
    'Inspect in the popup moves an open panel to the inspector',
    async ({ context, page, extensionId }) => {
        await openCapture(page, extensionId);
        await page.goto(
            `chrome-extension://${extensionId}/panel.html#/settings`
        );
        await expect(
            page.getByRole('heading', { name: 'Settings' })
        ).toBeVisible();
        const popup = await context.newPage();
        await popup.goto(`chrome-extension://${extensionId}/popup.html`);
        await popup.getByRole('button', { name: 'Inspect' }).click();

        await expect(page.getByText('Frame 1 / 12 · +0 ms')).toBeVisible();
    }
);
