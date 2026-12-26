import { fakeBrowser } from '@webext-core/fake-browser';

// The fake has no commands, ports or permissions, and the pages need all three.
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
Object.assign(fakeBrowser.runtime.onConnect, {
    addListener: () => undefined,
    removeListener: () => undefined,
});

/** Takes the place of the browser APIs in Storybook, so WXT storage keeps its values in memory. */
export const browser = fakeBrowser;
