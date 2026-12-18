import { fakeBrowser } from '@webext-core/fake-browser';

/** Takes the place of @wxt-dev/browser in Storybook, so WXT storage keeps its values in memory. */
export const browser = fakeBrowser;
