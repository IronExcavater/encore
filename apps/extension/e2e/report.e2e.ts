import { expect, type Page } from '@playwright/test';

import { closingMenuSession } from '@encore/capture/fixtures';
import { writeReport } from '@encore/capture/report';
import type { Session } from '@encore/capture/session';

import extensionTest from './extensionTest';
import { seedCapture } from './seedCapture';

async function openReport(
    page: Page,
    extensionId: string,
    sessions: Session[]
) {
    await page.goto(`chrome-extension://${extensionId}/panel.html`);
    await seedCapture(page, {
        status: 'idle',
        tabId: 1,
        host: 'localhost:6006',
        sessions,
        error: null,
    });
    await page.getByRole('tab', { name: 'Report' }).click();
}

extensionTest(
    'the report names the 90 px move',
    async ({ page, extensionId }) => {
        await openReport(page, extensionId, [
            closingMenuSession({ fixed: false }),
        ]);

        await expect(
            page
                .getByRole('tabpanel', { name: 'Report' })
                .getByText('Column menu moved 90 px while closing')
        ).toBeVisible();
    }
);

extensionTest(
    'the copied report is the report shown',
    async ({ context, page, extensionId }) => {
        await context.grantPermissions(['clipboard-read', 'clipboard-write']);
        const session = closingMenuSession({ fixed: false });
        const expected = 'fade out at the original position';
        await openReport(page, extensionId, [session]);
        await page
            .getByRole('textbox', { name: 'Expected behaviour' })
            .fill(expected);
        await expect(
            page.getByText(`Expected behaviour — ${expected}`)
        ).toBeVisible();
        await page.getByRole('button', { name: 'Copy report' }).click();

        await expect(page.getByText('Report copied')).toBeVisible();
        const copied = await page.evaluate(() =>
            navigator.clipboard.readText()
        );
        // Windows gives the clipboard its own line ends.
        expect(copied.replaceAll('\r\n', '\n')).toBe(
            writeReport(session, { expected })
        );
    }
);

extensionTest(
    'the report compares two captures',
    async ({ page, extensionId }) => {
        await openReport(page, extensionId, [
            closingMenuSession({ fixed: false }),
            closingMenuSession({ fixed: true }),
        ]);

        await expect(page.getByText('after 405 px throughout')).toBeVisible();
    }
);
