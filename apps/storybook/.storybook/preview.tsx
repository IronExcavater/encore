import addonA11y from '@storybook/addon-a11y';
import addonDocs from '@storybook/addon-docs';
import { definePreview } from '@storybook/react-vite';
import { configure } from 'storybook/test';
import { create } from 'storybook/theming';

import '@encore/ui/font';
import './preview.css';

// Three browsers share one CI machine and a frame can take two seconds, so every wait has room for that.
configure({ asyncUtilTimeout: 5000 });

export default definePreview({
    addons: [addonDocs(), addonA11y()],
    parameters: {
        // An accessibility violation fails the story test, in the Storybook UI and in CI.
        a11y: {
            test: 'error',
            context: {
                include: ['body'],
                // Base UI's hidden focus guards pass focus on at once, so a person never lands on one.
                exclude: ['[data-base-ui-focus-guard]'],
            },
        },
        layout: 'centered',
        // A docs page, like Tokens, is dark like a story.
        docs: {
            // Storybook mixes theme colours with polished, which can't read a CSS variable, so preview.css sets the background.
            theme: create({ base: 'dark', fontBase: 'var(--font-sans)' }),
        },
    },
});
