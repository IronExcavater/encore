import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import type { StorybookConfig } from '@storybook/react-vite';

const config: StorybookConfig = {
    framework: getAbsolutePath('@storybook/react-vite'),
    // Storybook reads docs pages from plain .mdx files, not from .stories.mdx files.
    stories: ['../stories/**/*.@(mdx|stories.@(ts|tsx))'],
    addons: [
        getAbsolutePath('@storybook/addon-docs'),
        getAbsolutePath('@storybook/addon-a11y'),
        getAbsolutePath('@storybook/addon-vitest'),
        getAbsolutePath('storybook-dark-mode'),
    ],
    // Storybook reads no prop types, so each control comes from the story's args.
    typescript: { reactDocgen: false },
    viteFinal: (config) => {
        config.plugins?.push(tailwindcss());
        return config;
    },
};

export default config;

// Storybook loads each addon from its folder, so it doesn't depend on how the monorepo links packages.
function getAbsolutePath(value: string): string {
    return dirname(fileURLToPath(import.meta.resolve(`${value}/package.json`)));
}
