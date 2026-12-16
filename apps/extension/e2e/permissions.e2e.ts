import { expect, type Page } from '@playwright/test';
import type { browser } from 'wxt/browser';

import extensionTest from './extensionTest';

// An extension page has the chrome global, but the e2e files have no type for it.
declare const chrome: typeof browser;

// A token that stays fresh for the whole test, with the scopes that a sign-in gave.
async function storeTokens(page: Page, scope: string) {
    await page.evaluate(
        (scope) =>
            chrome.storage.local.set({
                spotifyTokens: {
                    accessToken: 'a1',
                    refreshToken: 'r1',
                    expiresAt: Date.now() + 3_600_000,
                    scope,
                },
            }),
        scope
    );
}

async function signInBeforePlayback(page: Page) {
    await storeTokens(page, 'user-read-private user-read-currently-playing');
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

extensionTest(
    'the permissions toast closes when the person signs out',
    async ({ page, extensionId }) => {
        await page.goto(`chrome-extension://${extensionId}/popup.html`);
        await signInBeforePlayback(page);
        const toast = page.getByText('Encore needs new Spotify permissions');
        await expect(toast).toBeVisible();

        await page.getByRole('button', { name: 'Account' }).click();
        await page.getByRole('menuitem', { name: 'Sign out' }).click();
        await expect(page.getByRole('banner')).toHaveCount(0);
        await expect(toast).toHaveCount(0);
    }
);

extensionTest(
    'the permissions dialog closes when a sign-in gives every permission',
    async ({ page, extensionId }) => {
        await page.goto(`chrome-extension://${extensionId}/popup.html`);
        await signInBeforePlayback(page);
        await page.getByRole('button', { name: 'Review' }).click();
        const dialog = page.getByRole('dialog', {
            name: 'Allow new permissions',
        });
        await expect(dialog).toBeVisible();

        // Another surface signs in, and this one reads the new status when it shows again.
        await storeTokens(
            page,
            'user-read-private user-read-playback-state user-modify-playback-state'
        );
        await page.evaluate(() =>
            window.dispatchEvent(new Event('visibilitychange'))
        );
        await expect(dialog).toHaveCount(0);
    }
);

extensionTest(
    'a failed sign-in for new permissions shows its error when the popup opens again',
    async ({ page, extensionId }) => {
        await page.goto(`chrome-extension://${extensionId}/popup.html`);
        await signInBeforePlayback(page);
        await expect(
            page.getByText('Encore needs new Spotify permissions')
        ).toBeVisible();

        // The popup closes for Spotify's sign-in window, and the background saves the failure.
        await page.evaluate(() =>
            chrome.storage.session.set({
                signInError: { code: 'offline', source: 'spotify' },
            })
        );
        await page.reload();
        const toasts = page.getByRole('region', { name: 'Notifications' });
        await expect(
            toasts.getByText("Can't connect to Spotify. Check your connection.")
        ).toBeVisible();
    }
);
