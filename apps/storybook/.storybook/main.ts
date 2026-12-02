import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineMain } from '@storybook/react-vite/node';
import tailwindcss from '@tailwindcss/vite';

export default defineMain({
    framework: getAbsolutePath('@storybook/react-vite'),
    // Storybook reads docs pages from plain .mdx files, not from .stories.mdx files.
    stories: ['../stories/**/*.@(mdx|stories.@(ts|tsx))'],
    addons: [
        getAbsolutePath('@storybook/addon-docs'),
        getAbsolutePath('@storybook/addon-a11y'),
        getAbsolutePath('@storybook/addon-vitest'),
    ],
    viteFinal: (config) => {
        config.plugins?.push(tailwindcss());
        return config;
    },
});

// Storybook loads each addon from its folder, so it doesn't depend on how the monorepo links packages.
function getAbsolutePath(value: string): string {
    return dirname(fileURLToPath(import.meta.resolve(`${value}/package.json`)));
}
