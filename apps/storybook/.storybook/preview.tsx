import {
    DocsContainer,
    type DocsContainerProps,
} from '@storybook/addon-docs/blocks';
import type { Preview } from '@storybook/react-vite';
import { useDarkMode } from 'storybook-dark-mode';
import { configure } from 'storybook/test';
import { themes } from 'storybook/theming';

import '@encore/ui/font';
import './preview.css';

// Three browsers share one CI machine and a frame can take two seconds, so every wait has room for that.
configure({ asyncUtilTimeout: 5000 });

// The toolbar switch sets the Storybook UI, so the Tokens page follows it here.
function ThemedDocsContainer(props: DocsContainerProps) {
    const theme = useDarkMode() ? themes.dark : themes.light;
    return <DocsContainer {...props} theme={theme} />;
}

const preview: Preview = {
    parameters: {
        docs: { container: ThemedDocsContainer },
        // An accessibility violation fails the story test, in the Storybook UI and in CI.
        a11y: { test: 'error' },
        layout: 'centered',
    },
};

export default preview;
