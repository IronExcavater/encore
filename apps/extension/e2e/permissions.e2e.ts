import { expect, type Page } from '@playwright/test';
import type { browser } from 'wxt/browser';

import extensionTest from './extensionTest';

// An extension page has the chrome global, but the e2e files have no type for it.
declare const chrome: typeof browser;

// A sign-in from before playback, with a token that stays fresh for the whole test.
async function signInBeforePlayback(page: Page) {
    await page.evaluate(() =>
        chrome.storage.local.set({
            spotifyTokens: {
                accessToken: 'a1',
                refreshToken: 'r1',
                expiresAt: Date.now() + 3_600_000,
                scope: 'user-read-private user-read-currently-playing',
            },
        })
    );
    await page.reload();
}

extensionTest.beforeEach(async ({ context }) => {
    // The test token is not real, so no request may reach Spotify.
    await context.route('https://api.spotify.com/**', (route) => route.abort());
});

extensionTest(
    'a sign-in from before playback gets a toast that opens the permissions dialog',
    async ({ page, extensionId }) => {
        await page.goto(`chrome-extension://${extensionId}/popup.html`);
        await signInBeforePlayback(page);

        await page.getByRole('button', { name: 'Review' }).click();
        const dialog = page.getByRole('dialog', {
            name: 'Allow new permissions',
        });
        await expect(dialog.getByText('What you play')).toBeVisible();
        await expect(dialog.getByText('Playback control')).toBeVisible();
        await expect(dialog.getByText('Your profile')).toHaveCount(0);

        await dialog.getByRole('button', { name: 'Not now' }).click();
        await expect(dialog).toHaveCount(0);
    }
);

extensionTest(
    'the permissions toast shows once in a browser session',
    async ({ page, extensionId }) => {
        await page.goto(`chrome-extension://${extensionId}/popup.html`);
        await signInBeforePlayback(page);
        await expect(
            page.getByText('Encore needs new Spotify permissions')
        ).toBeVisible();

        await page.reload();
        await expect(page.getByRole('banner')).toBeVisible();
        await expect(
            page.getByText('Encore needs new Spotify permissions')
        ).toHaveCount(0);
    }
);

extensionTest(
    'the account menu opens the permissions dialog while a permission is missing',
    async ({ page, extensionId }) => {
        await page.goto(`chrome-extension://${extensionId}/popup.html`);
        await signInBeforePlayback(page);

        await page.getByRole('button', { name: 'Account' }).click();
        await page
            .getByRole('menuitem', { name: 'Review permissions' })
            .click();
        await expect(
            page.getByRole('dialog', { name: 'Allow new permissions' })
        ).toBeVisible();
    }
);
