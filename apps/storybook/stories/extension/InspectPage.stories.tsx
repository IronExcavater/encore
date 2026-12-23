import { expect, waitFor, within } from 'storybook/test';

import { closingMenuSession } from '@encore/capture/fixtures';

import InspectPage from '@/features/inspect/InspectPage';
import { AppError } from '@/shared/AppError';
import { captureProxy } from '@/shared/captureProxy';

import preview from '../../.storybook/preview';
import { AppFrame, pretendCapture } from './shared';

const meta = preview.meta({
    component: InspectPage,
    beforeEach: () => pretendCapture([closingMenuSession({ fixed: false })]),
    render: () => (
        <AppFrame surface="sidepanel">
            <InspectPage />
        </AppFrame>
    ),
});

/** A capture of a menu that moves 90 px while it closes. A person steps through it, names a target and reads the events. */
export const ClosingMenu = meta.story({
    play: async ({ canvas, userEvent, step }) => {
        const page = within(document.body);
        await canvas.findByText('Frame 1 / 12 · +0 ms');

        await step(
            'Next change moves to the first frame that changed',
            async () => {
                await userEvent.click(
                    canvas.getByRole('button', { name: 'Next change' })
                );
                await expect(
                    canvas.getByText('Frame 4 / 12 · +48 ms')
                ).toBeVisible();
                await expect(
                    canvas.getByRole('slider', { name: 'Frame' })
                ).toHaveValue('3');
            }
        );

        await step('An arrow key on a button steps one frame', async () => {
            await userEvent.keyboard('{ArrowLeft}');
            await expect(
                canvas.getByText('Frame 3 / 12 · +32 ms')
            ).toBeVisible();
        });

        await step('An arrow key on the slider steps one frame', async () => {
            canvas.getByRole('slider', { name: 'Frame' }).focus();
            await userEvent.keyboard('{ArrowRight}');
            await expect(
                canvas.getByText('Frame 4 / 12 · +48 ms')
            ).toBeVisible();
        });

        await step('A new name shows in the table', async () => {
            await userEvent.click(
                canvas.getByRole('button', { name: 'Column menu' })
            );
            const name = await page.findByRole('textbox', { name: 'Name' });
            await userEvent.clear(name);
            await userEvent.type(name, 'Sort menu');
            await userEvent.click(page.getByRole('button', { name: 'Save' }));
            await expect(
                await canvas.findByRole('button', { name: 'Sort menu' })
            ).toBeVisible();
        });

        await step('The Events tab lists the events in order', async () => {
            await userEvent.click(canvas.getByRole('tab', { name: 'Events' }));
            const events = await canvas.findAllByRole('listitem');
            await expect(events.map((event) => event.textContent)).toEqual([
                '+0 ms · Pointer down on Album options',
                '+0 ms · Pointer up on Album options',
                '+32 ms · Pointer down on Move right',
                '+32 ms · Pointer up on Move right',
            ]);
        });
    },
});

/** The outlines on the page follow the frame while the switch is on. */
export const Outlines = meta.story({
    play: async ({ canvas, userEvent }) => {
        await userEvent.click(
            await canvas.findByRole('switch', { name: 'Show outlines' })
        );
        await waitFor(() =>
            expect(captureProxy.outline).toHaveBeenLastCalledWith(0)
        );
        await userEvent.click(
            canvas.getByRole('button', { name: 'Next frame' })
        );
        await waitFor(() =>
            expect(captureProxy.outline).toHaveBeenLastCalledWith(1)
        );
    },
});

/** The captured page is gone, so the inspector says why it draws no outlines. */
export const LostPage = meta.story({
    beforeEach: () =>
        pretendCapture([closingMenuSession({ fixed: false })], {
            outline: async () => {
                throw new AppError('capture_lost', 'browser');
            },
        }),
    play: async ({ canvas, userEvent }) => {
        await userEvent.click(
            await canvas.findByRole('switch', { name: 'Show outlines' })
        );
        // The notice fades in, so it takes a moment to show.
        await waitFor(() => expect(canvas.getByRole('alert')).toBeVisible());
        await expect(canvas.getByRole('alert')).toHaveTextContent(
            'The capture stopped when the page changed.'
        );
    },
});

/** Before the first capture, the inspector says how to start one. */
export const NoCapture = meta.story({
    beforeEach: () => pretendCapture([]),
    play: async ({ canvas }) => {
        await expect(
            await canvas.findByText(
                'No capture yet. Press Alt+Shift+R on a page, or open Encore and select Record.'
            )
        ).toBeVisible();
    },
});
