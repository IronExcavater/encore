import { expect, fn, within } from 'storybook/test';

import List from '@encore/ui/List';
import Text from '@encore/ui/Text';

import preview from '../.storybook/preview';
import { makeReleases, type Release } from './shared';

const meta = preview.meta({
    component: List<Release>,
    args: {
        getKey: (release) => release.id,
        renderItem: (release) => (
            <div className="flex h-14 items-center gap-3 px-3">
                <img
                    src={release.cover}
                    alt=""
                    className="size-10 rounded-small"
                />
                <div className="min-w-0 flex-1">
                    <Text render={<p />} maxLines={1} className="font-bold">
                        {release.title}
                    </Text>
                    <Text
                        render={<p />}
                        maxLines={1}
                        className="text-small text-subdued"
                    >
                        {release.artist}
                    </Text>
                </div>
            </div>
        ),
    },
    argTypes: {
        items: { control: false },
        getKey: { control: false },
        renderItem: { control: false },
    },
    render: (args) => (
        <div className="h-80 w-80 overflow-hidden rounded-medium border bg-default">
            <List {...args} className="h-full" />
        </div>
    ),
});

/** The tracks of a playlist, one under the other. Only the rows in view render, and a person selects tracks. */
export const PlaylistTracks = meta.story({
    args: {
        'aria-label': 'Playlist tracks',
        items: makeReleases(500),
        layout: { itemSize: 56 },
        selectionMode: 'multiple',
        onValueChange: fn(),
    },
    play: async ({ canvas, args, userEvent, step }) => {
        const list = canvas.getByRole('grid', { name: 'Playlist tracks' });
        const track = (title: string) =>
            within(list).getByRole('gridcell', {
                name: new RegExp(`^${title} `),
            });

        await step('Only the rows in view render', async () => {
            await expect(within(list).getAllByRole('row').length).toBeLessThan(
                20
            );
            await expect(list).toHaveAttribute(
                'aria-rowcount',
                String(args.items.length)
            );
        });

        await step('The arrows move down the tracks', async () => {
            await userEvent.tab();
            await expect(track('Glass Harbour 1')).toHaveFocus();
            await userEvent.keyboard('{ArrowDown}');
            await expect(track('Paper Satellites 2')).toHaveFocus();
        });

        await step('Space selects the track with focus', async () => {
            await userEvent.keyboard(' ');
            await expect(track('Paper Satellites 2')).toHaveAttribute(
                'aria-selected',
                'true'
            );
            await expect(args.onValueChange).toHaveBeenLastCalledWith([2]);
        });
    },
});

/** The queue in columns, as many as the panel holds, so a wide panel shows more tracks at once. */
export const QueueInColumns = meta.story({
    args: {
        'aria-label': 'Queue',
        items: makeReleases(200),
        layout: { minLaneSize: 200, gap: 8, itemSize: 56 },
    },
    render: (args) => (
        <div className="h-80 w-[440px] overflow-hidden rounded-medium border bg-default">
            <List {...args} className="h-full" />
        </div>
    ),
    play: async ({ canvas, userEvent }) => {
        const list = canvas.getByRole('grid', { name: 'Queue' });
        const track = (title: string) =>
            within(list).getByRole('gridcell', {
                name: new RegExp(`^${title} `),
            });
        // Two columns, so the second track is beside the first and the third starts a new line.
        await expect(list).toHaveAttribute('aria-colcount', '2');
        await userEvent.tab();
        await userEvent.keyboard('{ArrowRight}');
        await expect(track('Paper Satellites 2')).toHaveFocus();
        await userEvent.keyboard('{ArrowDown}');
        await expect(track('Slow Orbit 4')).toHaveFocus();
    },
});

/** Quick picks flow across in three rows, and the shelf scrolls sideways. */
export const QuickPicks = meta.story({
    args: {
        'aria-label': 'Quick picks',
        items: makeReleases(60),
        layout: { orientation: 'horizontal', lanes: 3, gap: 8, itemSize: 240 },
    },
    render: (args) => (
        <div className="h-[184px] w-80 overflow-hidden rounded-medium border bg-default">
            <List {...args} className="h-full" />
        </div>
    ),
    play: async ({ canvas, userEvent }) => {
        const list = canvas.getByRole('grid', { name: 'Quick picks' });
        const track = (title: string) =>
            within(list).getByRole('gridcell', {
                name: new RegExp(`^${title} `),
            });
        // Three rows, so the track below is the next one and the track to the right is three on.
        await userEvent.tab();
        await userEvent.keyboard('{ArrowDown}');
        await expect(track('Paper Satellites 2')).toHaveFocus();
        await userEvent.keyboard('{ArrowRight}');
        await expect(track('Glass Harbour 5')).toHaveFocus();
    },
});
