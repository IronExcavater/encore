import { expect, spyOn } from 'storybook/test';

import { closingMenuSession } from '@encore/capture/fixtures';

import CapturePage from '@/features/capture/CapturePage';

import preview from '../../.storybook/preview';
import { browser } from './browser';
import { AppFrame, pretendCapture } from './shared';

const meta = preview.meta({
    component: CapturePage,
    beforeEach: () => pretendCapture([]),
    render: () => (
        <AppFrame surface="popup">
            <CapturePage />
        </AppFrame>
    ),
});

/** A person opens Encore for the first time, so the popup shows how a capture goes. */
export const FirstUse = meta.story({
    play: async ({ canvas, userEvent }) => {
        await expect(
            await canvas.findByRole('list', { name: 'How to capture a bug' })
        ).toBeVisible();
        await userEvent.click(canvas.getByRole('button', { name: 'Record' }));
        await expect(
            await canvas.findByText('Recording on localhost:6006')
        ).toBeVisible();
    },
});

/** With a capture to look at, Inspect comes first, and Discard brings back the first steps. */
export const LastCapture = meta.story({
    beforeEach: () => pretendCapture([closingMenuSession({ fixed: false })]),
    play: async ({ canvas, userEvent }) => {
        await expect(
            await canvas.findByRole('button', { name: 'Inspect' })
        ).toBeEnabled();
        await userEvent.click(canvas.getByRole('button', { name: 'Discard' }));
        await expect(
            await canvas.findByRole('list', { name: 'How to capture a bug' })
        ).toBeVisible();
        await expect(
            canvas.queryByRole('button', { name: 'Inspect' })
        ).not.toBeInTheDocument();
    },
});

/** Encore can't see a tab that no click in the toolbar opened, so it says how to reach it. */
export const HiddenTab = meta.story({
    beforeEach: () => {
        const query = spyOn(browser.tabs, 'query');
        query.mockImplementation(async () => [
            {
                id: 1,
                index: 0,
                windowId: 1,
                active: true,
                highlighted: true,
                pinned: false,
                incognito: false,
                selected: true,
                discarded: false,
                autoDiscardable: true,
                frozen: false,
                groupId: -1,
            },
        ]);
    },
    play: async ({ canvas }) => {
        await expect(
            await canvas.findByText(/press Alt\+Shift\+R on the page to record/)
        ).toBeVisible();
        await expect(
            canvas.queryByRole('button', { name: 'Record' })
        ).not.toBeInTheDocument();
    },
});
