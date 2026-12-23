import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineMain } from '@storybook/react-vite/node';
import tailwindcss from '@tailwindcss/vite';

// The components live in the library, outside this app, so the docgen reads them with the library's own tsconfig.
const UI_DIR = fileURLToPath(new URL('../../../packages/ui', import.meta.url));

export default defineMain({
    framework: getAbsolutePath('@storybook/react-vite'),
    // Storybook reads docs pages from plain .mdx files, not from .stories.mdx files.
    stories: ['../stories/**/*.@(mdx|stories.@(ts|tsx))'],
    addons: [
        getAbsolutePath('@storybook/addon-docs'),
        getAbsolutePath('@storybook/addon-a11y'),
        getAbsolutePath('@storybook/addon-vitest'),
    ],
    typescript: {
        // The TypeScript docgen follows prop types across files and modules, so the Controls panel shows each prop's JSDoc.
        reactDocgen: 'react-docgen-typescript',
        reactDocgenTypescriptOptions: {
            tsconfigPath: join(UI_DIR, 'tsconfig.json'),
            // Globs take forward slashes, also on Windows.
            include: [join(UI_DIR, 'src/**/*.tsx').replaceAll('\\', '/')],
            shouldExtractLiteralValuesFromEnum: true,
            shouldRemoveUndefinedFromOptional: true,
            // The props of HTML elements and Base UI come from node_modules, and hundreds of them would hide our own.
            propFilter: (prop) =>
                !prop.parent || !prop.parent.fileName.includes('node_modules'),
        },
    },
    viteFinal: (config) => {
        config.plugins?.push(tailwindcss());
        config.resolve ??= {};
        config.resolve.alias = [
            // The extension imports its own folders with @/.
            { find: /^@\//, replacement: localPath('../../extension/src/') },
            // Stories have no background, so the UI calls the answers that each story sets.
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

function localPath(path: string): string {
    return fileURLToPath(new URL(path, import.meta.url));
}

// Storybook loads each addon from its folder, so it doesn't depend on how the monorepo links packages.
function getAbsolutePath(value: string): string {
    return dirname(fileURLToPath(import.meta.resolve(`${value}/package.json`)));
}
