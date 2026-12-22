import type { Page } from '@playwright/test';
import type { browser } from 'wxt/browser';

import type { CaptureState } from '@/storage/capture';

// An extension page has the chrome global, but the e2e files have no type for it.
declare const chrome: typeof browser;

/** Puts a capture state in session storage from an extension page, as the background writes it. */
export async function seedCapture(
    page: Page,
    state: CaptureState
): Promise<void> {
    await page.evaluate(
        (value) => chrome.storage.session.set({ capture: value }),
        state
    );
}
