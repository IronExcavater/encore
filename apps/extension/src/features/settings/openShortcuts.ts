import { browser } from 'wxt/browser';

// The browser types come from Chrome, so they miss Firefox's own call.
type ShortcutApi = typeof browser.commands & {
    openShortcutSettings?: () => Promise<void>;
};

// Each Chromium browser opens its own page for this address.
const SHORTCUTS_URL = 'chrome://extensions/shortcuts';

/** Opens the browser's page for the shortcuts of extensions, because only the browser can change them. */
export async function openShortcuts(): Promise<void> {
    const commands: ShortcutApi = browser.commands;
    if (commands.openShortcutSettings !== undefined)
        return commands.openShortcutSettings();
    await browser.tabs.create({ url: SHORTCUTS_URL });
}
