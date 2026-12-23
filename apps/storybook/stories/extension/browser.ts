import { fakeBrowser } from '@webext-core/fake-browser';

// The fake has no commands and no ports, and the inspector needs both to render.
Object.assign(fakeBrowser.commands, {
    getAll: async () => [{ name: 'toggle-capture', shortcut: 'Alt+Shift+R' }],
});
Object.assign(fakeBrowser.runtime.onConnect, {
    addListener: () => undefined,
    removeListener: () => undefined,
});

/** Takes the place of the browser APIs in Storybook, so WXT storage keeps its values in memory. */
export const browser = fakeBrowser;
