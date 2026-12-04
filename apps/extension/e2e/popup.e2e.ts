import { expect } from '@playwright/test';

import extensionTest from './extensionTest';

extensionTest(
    'the popup shows the sign-in page to a person who is signed out',
    async ({ page, extensionId }) => {
        await page.goto(`chrome-extension://${extensionId}/popup.html`);
        await expect(
            page.getByRole('heading', { name: 'Encore', level: 1 })
        ).toBeVisible();
    }
);
