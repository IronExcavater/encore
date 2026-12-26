import { browser } from 'wxt/browser';

// The browser types come from Chrome, so they miss Firefox's own call.
type ShortcutApi = typeof browser.commands & {
    openShortcutSettings?: () => Promise<void>;
};

// Each Chromium browser opens its own page for this address.
const SHORTCUTS_URL = 'chrome://extensions/shortcuts';

// Safari has neither the call nor the page, and an extension's own address shows which engine runs it.
/** Whether an extension can open the browser's page for shortcuts. */
export function canOpenShortcuts(): boolean {
    const commands: ShortcutApi = browser.commands;
    return (
        commands.openShortcutSettings !== undefined ||
        browser.runtime.getURL('/').startsWith('chrome-extension:')
    );
}

/** Opens the browser's page for the shortcuts of extensions, because only the browser can change them. */
export async function openShortcuts(): Promise<void> {
    const commands: ShortcutApi = browser.commands;
    if (commands.openShortcutSettings !== undefined)
        return commands.openShortcutSettings();
    await browser.tabs.create({ url: SHORTCUTS_URL });
}
