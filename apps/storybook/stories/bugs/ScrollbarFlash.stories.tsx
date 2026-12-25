import { expect, waitFor } from 'storybook/test';

import preview from '../../.storybook/preview';
import './exposeRecorder';
import ScrollbarFlash from './ScrollbarFlash';

const meta = preview.meta({
    component: ScrollbarFlash,
    args: { fixed: false },
    play: async ({ canvas, userEvent }) => {
        await userEvent.click(
            canvas.getByRole('button', { name: 'Open panel' })
        );
        await expect(
            canvas.getByRole('button', { name: 'Close panel' })
        ).toHaveAttribute('aria-expanded', 'true');
        await waitFor(() => {
            const page = document.documentElement;
            void expect(page.scrollHeight).toBe(page.clientHeight);
        });
    },
});

/** #207 before the fix: the page scrolls for three frames as the panel opens. */
export const Broken = meta.story({});

/** #207 after the fix: the panel fits from its first frame. */
export const Fixed = meta.story({ args: { fixed: true } });
