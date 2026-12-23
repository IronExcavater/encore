import { browser } from 'wxt/browser';

/** The pattern for every page of a site. Firefox refuses a port in a pattern, so it covers every port of the host. */
export function toSitePattern(origin: string): string {
    const { protocol, hostname } = new URL(origin);
    return `${protocol}//${hostname}/*`;
}

/**
 * Asks once to record on every page of the site of a URL, and tells whether Encore may. Call it in a click handler,
 * with no await before it.
 */
export async function requestSite(url: string | undefined): Promise<boolean> {
    // Only a site on the web can be allowed, so the browser's own pages get no request.
    if (url === undefined || !/^https?:/.test(url)) return false;
    try {
        return await browser.permissions.request({
            origins: [toSitePattern(url)],
        });
    } catch (error) {
        // A failed request still records the tab through activeTab.
        console.error(error);
        return false;
    }
}
