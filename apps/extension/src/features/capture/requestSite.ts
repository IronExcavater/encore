import { browser } from 'wxt/browser';

/** The pattern for every page of a site. Firefox refuses a port in a pattern, so it covers every port of the host. */
export function toSitePattern(origin: string): string {
    const { protocol, hostname } = new URL(origin);
    return `${protocol}//${hostname}/*`;
}

/** Asks once to record on every page of a site, like `https://example.com`. Call it in a click handler. */
export function requestSite(origin: string): Promise<boolean> {
    return browser.permissions.request({ origins: [toSitePattern(origin)] });
}
