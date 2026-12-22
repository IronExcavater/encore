import { expect, waitFor } from 'storybook/test';

import preview from '../../.storybook/preview';
import ClosingMenu from './ClosingMenu';
import './exposeRecorder';

const meta = preview.meta({
    component: ClosingMenu,
    args: { fixed: false },
    play: async ({ canvas, userEvent, step }) => {
        await step('Album options opens the column menu', async () => {
            await userEvent.click(
                canvas.getByRole('button', { name: 'Album options' })
            );
            await expect(
                canvas.getByRole('dialog', { name: 'Column menu' })
            ).toBeVisible();
        });

        await step(
            'Move right moves Album after Added, and the menu closes',
            async () => {
                await userEvent.click(
                    canvas.getByRole('button', { name: 'Move right' })
                );
                await waitFor(() =>
                    expect(canvas.queryByRole('dialog')).toBeNull()
                );
                const options = canvas.getAllByRole('button', {
                    name: / options$/,
                });
                await expect(
                    options.map((button) => button.getAttribute('aria-label'))
                ).toEqual(['Title options', 'Added options', 'Album options']);
            }
        );
    },
});

/** #217 before the fix: the closing menu follows its column 90 px to the right as it fades out. */
export const Broken = meta.story({});

/** #217 after the fix: the closing menu fades out where it was. */
export const Fixed = meta.story({ args: { fixed: true } });
