import { expect } from '@playwright/test';

import { closingMenuSession } from '@encore/capture/fixtures';

import extensionTest from './extensionTest';
import { seedCapture } from './seedCapture';

// Chromium assigns no suggested key to an extension that Playwright loads, so the popup says where to set one.
extensionTest(
    'the popup offers to record, and says where to set a shortcut',
    async ({ page, extensionId }) => {
        await page.goto(`chrome-extension://${extensionId}/popup.html`);

        await expect(
            page.getByRole('button', { name: 'Record', exact: true })
        ).toBeVisible();
        await page.getByRole('link', { name: 'Set a shortcut' }).click();
        await expect(
            page.getByRole('heading', { name: 'Settings' })
        ).toBeVisible();
    }
);

extensionTest(
    'the popup offers to stop a capture that runs',
    async ({ page, extensionId }) => {
        await page.goto(`chrome-extension://${extensionId}/popup.html`);
        await seedCapture(page, {
            status: 'recording',
            tabId: 1,
            host: 'example.com',
            sessions: [],
            error: null,
        });

        await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible();
        await expect(page.getByText('Recording on example.com')).toBeVisible();
    }
);

extensionTest(
    'the popup names a page that Encore cannot capture',
    async ({ page, extensionId }) => {
        await page.goto(`chrome-extension://${extensionId}/popup.html`);
        // The browser keeps its own and the extension's pages closed to scripts, so Record fails on this one.
        await page.getByRole('button', { name: 'Record', exact: true }).click();

        await expect(page.getByRole('alert')).toContainText(
            "Encore can't capture on this page."
        );
    }
);

extensionTest(
    'the popup sums up the last capture',
    async ({ page, extensionId }) => {
        await page.goto(`chrome-extension://${extensionId}/popup.html`);
        await seedCapture(page, {
            status: 'idle',
            tabId: 1,
            host: 'localhost:6006',
            sessions: [closingMenuSession({ fixed: false })],
            error: null,
        });

        await expect(
            page.getByText('Capture 1 · 0.2 s · 12 frames')
        ).toBeVisible();
        await page.getByRole('button', { name: 'Discard' }).click();
        await expect(
            page.getByText('Capture 1 · 0.2 s · 12 frames')
        ).toHaveCount(0);
        await expect(
            page.getByRole('button', { name: 'Record', exact: true })
        ).toBeVisible();
    }
);

extensionTest(
    'the page follows the active tab and says how to reach one it cannot see',
    async ({ context, page, extensionId }) => {
        await page.goto(`chrome-extension://${extensionId}/popup.html`);
        await expect(
            page.getByRole('button', { name: 'Record', exact: true })
        ).toBeEnabled();

        // A click in a side panel grants no access, so a tab that Encore can't see needs the toolbar or the shortcut.
        const other = await context.newPage();
        await other.goto('data:text/html,<title>Other</title>');
        await other.bringToFront();
        await expect(
            page.getByText(/Encore can't reach this tab yet\./)
        ).toBeVisible();
        await expect(
            page.getByRole('button', { name: 'Record', exact: true })
        ).toHaveCount(0);

        await page.bringToFront();
        await expect(
            page.getByRole('button', { name: 'Record', exact: true })
        ).toBeEnabled();
    }
);
