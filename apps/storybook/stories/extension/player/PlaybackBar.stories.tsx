import { fakeBrowser } from '@webext-core/fake-browser';
import { expect, waitFor, within } from 'storybook/test';

import type { Surface } from '@/app/surface/types';
import PlaybackBar from '@/features/player/PlaybackBar';
import type { Playback } from '@/shared/playback';

import preview from '../../../.storybook/preview';
import { setBackground } from '../background';
import { AppFrame, PLAYING, pretendPlayer, SIGNED_IN } from '../shared';

const meta = preview
    .type<{
        args: { surface: Surface; playback: Playback; hasPremium: boolean };
    }>()
    .meta({
        render: () => <PlaybackBar />,
        decorators: [
            (Story, { args }) => (
                <AppFrame surface={args.surface}>
                    <Story />
                </AppFrame>
            ),
        ],
        args: { surface: 'popup', playback: PLAYING, hasPremium: true },
        beforeEach: ({ args }) => {
            fakeBrowser.reset();
            setBackground({
                auth: { getStatus: async () => SIGNED_IN },
                player: pretendPlayer(args.playback, {
                    hasPremium: args.hasPremium,
                }),
            });
        },
    });

export const Playing = meta.story({
    play: async ({ args, canvas, userEvent, step }) => {
        const bar = await canvas.findByRole('region', { name: 'Playback' });
        await step('shows the track that plays', async () => {
            await expect(bar).toHaveTextContent(args.playback.item?.name ?? '');
        });
        await step('pause shows play at once', async () => {
            await userEvent.click(
                await canvas.findByRole('button', { name: 'Pause' })
            );
            // The control updates after an async onMutate, so the click can return first.
            await waitFor(() =>
                expect(
                    canvas.getByRole('button', { name: 'Play' })
                ).toBeInTheDocument()
            );
        });
    },
});

export const LongNames = meta.story({
    args: {
        playback: {
            ...PLAYING,
            item: PLAYING.item && {
                ...PLAYING.item,
                name: 'An Extremely Long Song Title That Goes On And On (Extended Remix Version)',
                artists: ['Lumen Fields', 'The Harbour Choir', 'Somebody Else'],
            },
        },
    },
    play: async ({ canvas }) => {
        const bar = await canvas.findByRole('region', { name: 'Playback' });
        // The frame is 360 px wide, and long names scroll in place of widening the bar.
        await expect(bar.getBoundingClientRect().width).toBeLessThanOrEqual(
            361
        );
    },
});

export const MoreControls = meta.story({
    play: async ({ canvas, userEvent }) => {
        await userEvent.click(
            await canvas.findByRole('button', { name: 'More controls' })
        );
        const shuffle = canvas.getByRole('button', { name: 'Shuffle' });
        await userEvent.click(shuffle);
        await waitFor(() =>
            expect(shuffle).toHaveAttribute('aria-pressed', 'true')
        );
    },
});

export const FreeAccount = meta.story({
    args: { hasPremium: false },
    parameters: {
        // Base UI hides an error toast until it gets focus, because a live region reads it out already.
        a11y: {
            config: { rules: [{ id: 'aria-hidden-focus', enabled: false }] },
        },
    },
    play: async ({ canvas, canvasElement, userEvent }) => {
        // The toast shows in a portal outside the story's canvas.
        const page = within(canvasElement.ownerDocument.body);
        await userEvent.click(
            await canvas.findByRole('button', { name: 'Pause' })
        );
        await expect(await page.findByRole('alert')).toHaveTextContent(
            'Spotify Premium is needed to control playback from Encore.'
        );
        await waitFor(() =>
            expect(canvas.getByRole('button', { name: 'Pause' })).toBeDisabled()
        );
    },
});
