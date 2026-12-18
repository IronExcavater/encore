import { useState } from 'react';
import { expect, fn, waitFor, within } from 'storybook/test';

import CollectionHandle from '@encore/ui/CollectionHandle';
import List, { type ListProps } from '@encore/ui/List';
import Text from '@encore/ui/Text';

import preview from '../.storybook/preview';
import { findScroller, makeReleases, type Release } from './shared';

// The playlist keeps its own order, so a drop moves the track in the list.
function OrderedPlaylist(args: ListProps<Release>) {
    const [items, setItems] = useState(args.items);
    const move = (from: number, to: number) => {
        args.onReorder?.(from, to);
        setItems((current) => {
            const next = [...current];
            const [moved] = next.splice(from, 1);
            if (moved) next.splice(to, 0, moved);
            return next;
        });
    };
    return (
        <div className="h-80 w-80 overflow-hidden rounded-medium bg-default">
            <List {...args} items={items} onReorder={move} className="h-full" />
        </div>
    );
}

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
        <div className="h-80 w-80 overflow-hidden rounded-medium bg-default">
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
        <div className="h-80 w-[440px] overflow-hidden rounded-medium bg-default">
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
        <div className="h-[184px] w-80 overflow-hidden rounded-medium bg-default">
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

/** A playlist in the order a person sets: they drag a track by its handle, or pick it up with Space and the arrows. */
export const PlaylistOrder = meta.story({
    args: {
        'aria-label': 'Playlist order',
        items: makeReleases(50),
        layout: { itemSize: 56 },
        onReorder: fn(),
        renderItem: (release) => (
            <div className="flex h-14 items-center gap-3 px-3">
                <img
                    src={release.cover}
                    alt=""
                    className="size-10 rounded-small"
                />
                <Text
                    render={<p />}
                    maxLines={1}
                    className="min-w-0 flex-1 font-bold"
                >
                    {release.title}
                </Text>
                <CollectionHandle aria-label={`Move ${release.title}`} />
            </div>
        ),
    },
    render: (args) => <OrderedPlaylist {...args} />,
    play: async ({ canvas, args, userEvent, step }) => {
        const list = canvas.getByRole('grid', { name: 'Playlist order' });
        const handle = (title: string) =>
            within(list).getByRole('button', { name: `Move ${title}` });
        const rowOf = (title: string) =>
            handle(title)
                .closest('[role="row"]')
                ?.getAttribute('aria-rowindex');
        const status = canvas.getByRole('status');
        const topOf = (title: string) =>
            handle(title).closest('[role="gridcell"]')?.getBoundingClientRect()
                .top ?? Number.NaN;

        await step(
            'Space on a handle picks the track up and the arrows move it',
            async () => {
                await userEvent.tab();
                await userEvent.keyboard('{Enter}');
                await expect(handle('Glass Harbour 1')).toHaveFocus();
                await userEvent.keyboard(' ');
                await waitFor(() =>
                    expect(status).toHaveTextContent('Picked up item 1 of 50.')
                );
                const firstTop = topOf('Glass Harbour 1');
                const secondTop = topOf('Paper Satellites 2');
                await userEvent.keyboard('{ArrowDown}');
                await waitFor(() =>
                    expect(status).toHaveTextContent('Over position 2 of 50.')
                );
                // The second track slides up into the first place, to open a gap where the first one lands.
                await waitFor(() =>
                    expect(
                        Math.abs(topOf('Paper Satellites 2') - firstTop)
                    ).toBeLessThanOrEqual(1)
                );
                await expect(secondTop).toBeGreaterThan(firstTop);
                await userEvent.keyboard('{ArrowDown}');
                await waitFor(() =>
                    expect(status).toHaveTextContent('Over position 3 of 50.')
                );
                await userEvent.keyboard(' ');
                await expect(args.onReorder).toHaveBeenCalledWith(0, 2);
                await waitFor(() => expect(rowOf('Glass Harbour 1')).toBe('3'));
            }
        );

        await step(
            'Focus comes back to the handle of the moved track',
            async () => {
                await waitFor(() =>
                    expect(handle('Glass Harbour 1')).toHaveFocus()
                );
            }
        );

        await step('Escape puts the track back where it was', async () => {
            // The third track is now the one above the moved track.
            const aboveTop = topOf('Northern Static 3');
            await userEvent.keyboard(' ');
            await userEvent.keyboard('{ArrowUp}');
            await waitFor(() =>
                expect(topOf('Northern Static 3')).toBeGreaterThan(aboveTop + 1)
            );
            await userEvent.keyboard('{Escape}');
            await waitFor(() =>
                expect(status).toHaveTextContent('Move cancelled.')
            );
            await waitFor(() =>
                expect(
                    Math.abs(topOf('Northern Static 3') - aboveTop)
                ).toBeLessThanOrEqual(1)
            );
            await expect(args.onReorder).toHaveBeenCalledTimes(1);
            await expect(rowOf('Glass Harbour 1')).toBe('3');
            await waitFor(() =>
                expect(handle('Glass Harbour 1')).toHaveFocus()
            );
        });

        await step(
            'A drag to the bottom edge scrolls to tracks that were not rendered',
            async () => {
                const grip = handle('Paper Satellites 2');
                // dnd-kit captures the pointer on the body, which Firefox refuses for a pointer that userEvent makes.
                document.body.setPointerCapture = () => {};
                const scroller = findScroller(list);
                const view = scroller.getBoundingClientRect();
                const start = grip.getBoundingClientRect();
                const x = start.left + start.width / 2;
                await userEvent.pointer({
                    keys: '[MouseLeft>]',
                    target: grip,
                    coords: { clientX: x, clientY: start.top + 4 },
                });
                // The dragged item lets the pointer through, so the pointer moves over the list.
                await userEvent.pointer({
                    target: scroller,
                    coords: { clientX: x, clientY: view.bottom - 8 },
                });
                await waitFor(() =>
                    expect(scroller.scrollTop).toBeGreaterThan(400)
                );
                await userEvent.pointer({
                    keys: '[/MouseLeft]',
                    target: scroller,
                    coords: { clientX: x, clientY: view.bottom - 8 },
                });
                await expect(args.onReorder).toHaveBeenCalledTimes(2);
                // The track lands far below the rows that rendered at the start.
                await waitFor(() =>
                    expect(Number(rowOf('Paper Satellites 2'))).toBeGreaterThan(
                        9
                    )
                );
            }
        );
    },
});
