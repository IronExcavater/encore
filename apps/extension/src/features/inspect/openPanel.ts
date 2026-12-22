import { browser } from 'wxt/browser';

// The browser types come from Chrome, so they show a side panel in every browser and no Firefox sidebar.
type PanelApis = {
    sidePanel?: typeof browser.sidePanel | undefined;
    sidebarAction?: { open(): Promise<void> } | undefined;
};

/**
 * Opens the side panel in the window, or the sidebar in Firefox, or a tab in Safari, which has neither. Call it in
 * the click handler with no await before it, because a browser opens a panel only during a click.
 */
export function openPanel(windowId: number): Promise<void> {
    const { sidePanel, sidebarAction }: PanelApis = browser;
    if (sidePanel !== undefined) return sidePanel.open({ windowId });
    if (sidebarAction !== undefined) return sidebarAction.open();
    return browser.tabs
        .create({ url: browser.runtime.getURL('/panel.html') })
        .then(() => undefined);
}
