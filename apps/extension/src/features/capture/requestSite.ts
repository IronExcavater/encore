import { browser } from 'wxt/browser';

/** Asks once to record on every page of a site, like `https://example.com`. Call it in a click handler. */
export function requestSite(origin: string): Promise<boolean> {
    return browser.permissions.request({ origins: [`${origin}/*`] });
}
