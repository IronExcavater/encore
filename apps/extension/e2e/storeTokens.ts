import type { Page } from '@playwright/test';
import type { browser } from 'wxt/browser';

// An extension page has the chrome global, but the e2e files have no type for it.
declare const chrome: typeof browser;

/** Stores a Spotify token that stays fresh for the whole test, with the scopes that a sign-in gave. */
export default async function storeTokens(
    page: Page,
    scope: string
): Promise<void> {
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
