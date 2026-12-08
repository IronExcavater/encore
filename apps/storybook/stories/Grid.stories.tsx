import { expect, waitFor, within } from 'storybook/test';

import Grid from '@encore/ui/Grid';

import preview from '../.storybook/preview';
import { makeReleases, type Release } from './shared';

const meta = preview.meta({
    component: Grid<Release>,
    args: {
        getKey: (release) => release.id,
        renderItem: (release) => (
            <img
                src={release.cover}
                alt={release.title}
                className="size-full rounded-small object-cover"
            />
        ),
    },
    argTypes: {
        items: { control: false },
        getKey: { control: false },
        renderItem: { control: false },
    },
    render: (args) => (
        <div
            data-testid="panel"
            className="h-80 w-80 overflow-hidden rounded-medium border bg-default p-2"
        >
            <Grid {...args} className="h-full" />
        </div>
    ),
});

/** Album covers stay square in any width, and the panel holds as many lanes as fit. */
export const CoverGrid = meta.story({
    args: {
        'aria-label': 'Album covers',
        items: makeReleases(500),
        layout: { minLaneSize: 92, gap: 8, aspectRatio: 1 },
    },
    play: async ({ canvas, userEvent, step }) => {
        const grid = canvas.getByRole('grid', { name: 'Album covers' });
        const cover = (title: string) =>
            within(grid).getByRole('gridcell', {
                name: new RegExp(`^${title}$`),
            });
        const isSquare = (title: string) => {
            const { width, height } = cover(title).getBoundingClientRect();
            return expect(Math.abs(width - height)).toBeLessThanOrEqual(1);
        };

        await step('Each cover is square', async () => {
            // Three lanes of 92px and their gaps fit in the popup.
            await waitFor(() =>
                expect(grid).toHaveAttribute('aria-colcount', '3')
            );
            await waitFor(() => isSquare('Glass Harbour 1'));
        });

        await step(
            'A wider panel holds more lanes of square covers',
            async () => {
                const panel = canvas.getByTestId('panel');
                panel.style.width = '440px';
                await waitFor(() =>
                    expect(grid).toHaveAttribute('aria-colcount', '4')
                );
                await waitFor(() => isSquare('Glass Harbour 1'));
            }
        );

        await step('The arrows move across and down the covers', async () => {
            await userEvent.tab();
            await userEvent.keyboard('{ArrowRight}');
            await expect(cover('Paper Satellites 2')).toHaveFocus();
            // Four lanes, so the cover below is four covers on.
            await userEvent.keyboard('{ArrowDown}');
            await expect(cover('Paper Satellites 6')).toHaveFocus();
        });
    },
});

/** Covers of different shapes stack in masonry, and each one goes to the lane that is shortest. */
export const CoverWall = meta.story({
    args: {
        'aria-label': 'Cover wall',
        items: makeReleases(300),
        layout: { type: 'masonry', lanes: 3, gap: 8, itemSize: 100 },
        renderItem: (release) => (
            <img
                src={release.cover}
                alt={release.title}
                className="w-full rounded-small object-cover"
                style={{ aspectRatio: `1 / ${release.ratio}` }}
            />
        ),
    },
    play: async ({ canvas }) => {
        const wall = canvas.getByRole('grid', { name: 'Cover wall' });
        const left = (title: string) =>
            within(wall)
                .getByRole('gridcell', { name: new RegExp(`^${title}$`) })
                .getBoundingClientRect().left;
        // The first three covers each start a lane, so they sit side by side.
        await waitFor(() => {
            expect(left('Paper Satellites 2')).toBeGreaterThan(
                left('Glass Harbour 1')
            );
            expect(left('Northern Static 3')).toBeGreaterThan(
                left('Paper Satellites 2')
            );
        });
    },
});
