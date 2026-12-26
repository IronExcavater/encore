import { fakeBrowser } from '@webext-core/fake-browser';

// The fake has no commands, ports, permissions, address or active tab, and the pages need all of them.
Object.assign(fakeBrowser.tabs, {
    query: async () => [{ id: 1, windowId: 1, url: 'http://localhost:6006/' }],
});
Object.assign(fakeBrowser.commands, {
    getAll: async () => [{ name: 'toggle-capture', shortcut: 'Alt+Shift+R' }],
});
Object.assign(fakeBrowser.permissions, {
    request: async () => true,
    getAll: async () => ({ origins: [] }),
    onAdded: { addListener: () => undefined, removeListener: () => undefined },
    onRemoved: {
        addListener: () => undefined,
        removeListener: () => undefined,
    },
});
Object.assign(fakeBrowser.runtime, {
    getURL: (path: string) => `chrome-extension://encore${path}`,
});
Object.assign(fakeBrowser.runtime.onConnect, {
    addListener: () => undefined,
    removeListener: () => undefined,
});

/** Takes the place of the browser APIs in Storybook, so WXT storage keeps its values in memory. */
export const browser = fakeBrowser;
