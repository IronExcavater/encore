import addonA11y from '@storybook/addon-a11y';
import addonDocs from '@storybook/addon-docs';
import { definePreview } from '@storybook/react-vite';
import { configure } from 'storybook/test';

import '@encore/ui/font';
import './preview.css';

// Three browsers share one CI machine and a frame can take two seconds, so every wait has room for that.
configure({ asyncUtilTimeout: 5000 });

export default definePreview({
    addons: [addonDocs(), addonA11y()],
    parameters: {
        // An accessibility violation fails the story test, in the Storybook UI and in CI.
        a11y: { test: 'error' },
        layout: 'centered',
    },
});
