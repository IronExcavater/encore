import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineMain } from '@storybook/react-vite/node';
import tailwindcss from '@tailwindcss/vite';

const STORY_FILES = '**/*.@(mdx|stories.@(ts|tsx))';

export default defineMain({
    framework: getAbsolutePath('@storybook/react-vite'),
    // The sidebar groups the library and the extension in two folders.
    stories: [
        { directory: '../stories/ui', titlePrefix: 'UI', files: STORY_FILES },
        {
            directory: '../stories/extension',
            titlePrefix: 'Extension',
            files: STORY_FILES,
        },
    ],
    addons: [
        getAbsolutePath('@storybook/addon-docs'),
        getAbsolutePath('@storybook/addon-a11y'),
        getAbsolutePath('@storybook/addon-vitest'),
    ],
    viteFinal: (config) => {
        config.plugins?.push(tailwindcss());
        config.resolve ??= {};
        config.resolve.alias = [
            // The extension imports its own folders with @/.
            { find: /^@\//, replacement: localPath('../../extension/src/') },
            // Stories have no background, so its proxies call the answers that each story sets.
            {
                find: /^@webext-core\/proxy-service$/,
                replacement: localPath('../stories/extension/background.ts'),
            },
            // Stories run outside an extension, so the browser APIs come from an in-memory fake.
            {
                find: /^@wxt-dev\/browser$/,
                replacement: localPath('../stories/extension/browser.ts'),
            },
        ];
        return config;
    },
});

// Storybook loads each addon from its folder, so it doesn't depend on how the monorepo links packages.
function getAbsolutePath(value: string): string {
    return dirname(fileURLToPath(import.meta.resolve(`${value}/package.json`)));
}

function localPath(path: string): string {
    return fileURLToPath(new URL(path, import.meta.url));
}
