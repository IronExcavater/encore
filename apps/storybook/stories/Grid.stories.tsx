import { useState } from 'react';
import { expect, fn, waitFor, within } from 'storybook/test';

import Grid, { type GridProps } from '@encore/ui/Grid';

import preview from '../.storybook/preview';
import { findScroller, makeReleases, type Release } from './shared';

// The covers keep their own order, so a drop moves the cover in the grid.
function OrderedCovers(args: GridProps<Release>) {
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
        <div className="h-80 w-80 overflow-hidden rounded-medium bg-default p-2">
            <Grid {...args} items={items} onReorder={move} className="h-full" />
        </div>
    );
}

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
            className="h-80 w-80 overflow-hidden rounded-medium bg-default p-2"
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

/** A shelf of covers that rests on whole rows after a scroll, and fades where more covers wait. */
export const SnapRows = meta.story({
    args: {
        'aria-label': 'Saved albums',
        items: makeReleases(60),
        layout: { minLaneSize: 92, gap: 8, aspectRatio: 1 },
        snap: true,
        fade: true,
    },
    play: async ({ canvas }) => {
        const grid = canvas.getByRole('grid', { name: 'Saved albums' });
        const scroller = findScroller(grid);
        await waitFor(() =>
            expect(within(grid).getAllByRole('row').length).toBeGreaterThan(1)
        );
        // Seventy pixels is past half a row, so the scroll settles on the start of the next row.
        scroller.scrollTop = 70;
        await waitFor(() => {
            const top = scroller.getBoundingClientRect().top;
            const distances = within(grid)
                .getAllByRole('row')
                .map((row) => Math.abs(row.getBoundingClientRect().top - top));
            return expect(Math.min(...distances)).toBeLessThanOrEqual(1);
        });
        await expect(scroller.scrollTop).toBeGreaterThan(1);
    },
});

/** Covers of different shapes stack in masonry, and each one goes to the lane that is shortest. A drag rearranges them. */
export const CoverWall = meta.story({
    args: {
        'aria-label': 'Cover wall',
        items: makeReleases(300),
        layout: { type: 'masonry', lanes: 3, gap: 8, itemSize: 100 },
        onReorder: fn(),
        renderItem: (release) => (
            <img
                src={release.cover}
                alt={release.title}
                className="w-full rounded-small object-cover"
                style={{ aspectRatio: `1 / ${release.ratio}` }}
            />
        ),
    },
    render: (args) => <OrderedCovers {...args} />,
    play: async ({ canvas, args, userEvent, step }) => {
        const wall = canvas.getByRole('grid', { name: 'Cover wall' });
        const cover = (title: string) =>
            within(wall).getByRole('gridcell', {
                name: new RegExp(`^${title}$`),
            });
        const left = (title: string) =>
            cover(title).getBoundingClientRect().left;
        // The pairs of covers whose boxes overlap, apart from the cover that a person drags.
        const findOverlaps = () => {
            const cells = within(wall)
                .getAllByRole('gridcell')
                .filter((cell) => !cell.hasAttribute('data-dnd-dragging'));
            const boxes = cells.map((cell) => cell.getBoundingClientRect());
            return boxes.filter((box, index) =>
                boxes
                    .slice(index + 1)
                    .some(
                        (other) =>
                            box.left < other.right - 1 &&
                            other.left < box.right - 1 &&
                            box.top < other.bottom - 1 &&
                            other.top < box.bottom - 1
                    )
            );
        };

        await step('The first three covers each start a lane', async () => {
            await waitFor(() => {
                expect(left('Paper Satellites 2')).toBeGreaterThan(
                    left('Glass Harbour 1')
                );
                expect(left('Northern Static 3')).toBeGreaterThan(
                    left('Paper Satellites 2')
                );
            });
        });

        await step(
            'A drag opens a gap, and the covers take the places of the new order',
            async () => {
                // dnd-kit captures the pointer on the body, which Firefox refuses for a pointer that userEvent makes.
                document.body.setPointerCapture = () => {};
                const first = cover('Glass Harbour 1').getBoundingClientRect();
                const second =
                    cover('Paper Satellites 2').getBoundingClientRect();
                const third =
                    cover('Northern Static 3').getBoundingClientRect();
                await userEvent.pointer({
                    keys: '[MouseLeft>]',
                    target: cover('Glass Harbour 1'),
                    coords: {
                        clientX: first.left + 20,
                        clientY: first.top + 20,
                    },
                });
                await userEvent.pointer({
                    target: wall,
                    coords: {
                        clientX: first.left + 30,
                        clientY: first.top + 30,
                    },
                });
                await userEvent.pointer({
                    target: wall,
                    coords: {
                        clientX: third.left + third.width / 2,
                        clientY: third.top + third.height / 2,
                    },
                });
                await waitFor(() =>
                    expect(canvas.getByRole('status')).toHaveTextContent(
                        'Over position 3 of 300.'
                    )
                );
                // The second cover is first now, and the third is second, so each takes the box before it.
                await waitFor(() => {
                    const moved =
                        cover('Paper Satellites 2').getBoundingClientRect();
                    expect(
                        Math.abs(moved.left - first.left)
                    ).toBeLessThanOrEqual(1);
                    expect(Math.abs(moved.top - first.top)).toBeLessThanOrEqual(
                        1
                    );
                    const next =
                        cover('Northern Static 3').getBoundingClientRect();
                    expect(
                        Math.abs(next.left - second.left)
                    ).toBeLessThanOrEqual(1);
                    expect(Math.abs(next.top - second.top)).toBeLessThanOrEqual(
                        1
                    );
                });
                // A later cover can change lane with no change of place, and no two covers overlap.
                await waitFor(() => expect(findOverlaps()).toHaveLength(0));
                await userEvent.pointer({
                    keys: '[/MouseLeft]',
                    target: wall,
                    coords: {
                        clientX: third.left + third.width / 2,
                        clientY: third.top + third.height / 2,
                    },
                });
                await expect(args.onReorder).toHaveBeenCalledWith(0, 2);
            }
        );

        await step(
            'A far drag lands where the pointer rests, and the wall keeps the preview after the drop',
            async () => {
                const from = cover('Slow Orbit 4').getBoundingClientRect();
                const target =
                    cover('Northern Static 7').getBoundingClientRect();
                await userEvent.pointer({
                    keys: '[MouseLeft>]',
                    target: cover('Slow Orbit 4'),
                    coords: { clientX: from.left + 20, clientY: from.top + 20 },
                });
                await userEvent.pointer({
                    target: wall,
                    coords: { clientX: from.left + 30, clientY: from.top + 30 },
                });
                const point = {
                    clientX: target.left + target.width / 2,
                    // Past the middle, on the side away from the gap.
                    clientY: target.top + target.height / 2 + 5,
                };
                await userEvent.pointer({ target: wall, coords: point });
                await waitFor(() =>
                    expect(canvas.getByRole('status')).toHaveTextContent(
                        'Over position 7 of 300.'
                    )
                );
                // A hand never rests quite still, and a small move keeps the gap where it is.
                await userEvent.pointer({
                    target: wall,
                    coords: { ...point, clientY: point.clientY + 1 },
                });
                await expect(canvas.getByRole('status')).toHaveTextContent(
                    'Over position 7 of 300.'
                );
                await waitFor(() => expect(findOverlaps()).toHaveLength(0));
                // The wall lays itself out again after the drop, in the places that the preview showed.
                // The covers slide to their places, so the boxes count once the slides end.
                await waitFor(() =>
                    expect(wall.getAnimations({ subtree: true })).toHaveLength(
                        0
                    )
                );
                const names = [
                    'Glass Harbour 5',
                    'Northern Static 7',
                    'Slow Orbit 8',
                ];
                // The first cover keeps its place, so the boxes count from it and a small scroll doesn't matter.
                const placeOf = (name: string) => {
                    const box = cover(name).getBoundingClientRect();
                    const first =
                        cover('Paper Satellites 2').getBoundingClientRect();
                    return {
                        left: box.left - first.left,
                        top: box.top - first.top,
                    };
                };
                const shown = names.map(placeOf);
                await userEvent.pointer({
                    keys: '[/MouseLeft]',
                    target: wall,
                    coords: point,
                });
                await expect(args.onReorder).toHaveBeenLastCalledWith(3, 6);
                await waitFor(() =>
                    names.forEach((name, index) => {
                        const box = placeOf(name);
                        expect(
                            Math.abs(box.left - (shown[index]?.left ?? 0)),
                            `${name} left`
                        ).toBeLessThanOrEqual(1);
                        expect(
                            Math.abs(box.top - (shown[index]?.top ?? 0)),
                            `${name} top`
                        ).toBeLessThanOrEqual(1);
                    })
                );
            }
        );
    },
});

/** Pinned albums in the order a person sets: they drag a cover to another place, also to another row. */
export const PinnedAlbums = meta.story({
    args: {
        'aria-label': 'Pinned albums',
        items: makeReleases(30),
        layout: { minLaneSize: 92, gap: 8, aspectRatio: 1 },
        onReorder: fn(),
    },
    render: (args) => <OrderedCovers {...args} />,
    play: async ({ canvas, args, userEvent }) => {
        const grid = canvas.getByRole('grid', { name: 'Pinned albums' });
        const cover = (title: string) =>
            within(grid).getByRole('gridcell', {
                name: new RegExp(`^${title}$`),
            });
        const first = cover('Glass Harbour 1');
        // dnd-kit captures the pointer on the body, which Firefox refuses for a pointer that userEvent makes.
        document.body.setPointerCapture = () => {};
        const from = first.getBoundingClientRect();
        const to = cover('Glass Harbour 5').getBoundingClientRect();
        await userEvent.pointer({
            keys: '[MouseLeft>]',
            target: first,
            coords: { clientX: from.left + 20, clientY: from.top + 20 },
        });
        // The dragged cover lets the pointer through, so the pointer moves over the cover below.
        const target = cover('Glass Harbour 5');
        await userEvent.pointer({
            target,
            coords: { clientX: from.left + 30, clientY: from.top + 30 },
        });
        await userEvent.pointer({
            target,
            coords: {
                clientX: to.left + to.width / 2,
                clientY: to.top + to.height / 2,
            },
        });
        // The drag finds the cover under the pointer on a later frame, so the drop waits for it.
        await waitFor(() =>
            expect(canvas.getByRole('status')).toHaveTextContent(
                'Over position 5 of 30.'
            )
        );
        // Each cover between moves back one place, so the second cover now sits where the first one was.
        await waitFor(() => {
            const moved = cover('Paper Satellites 2').getBoundingClientRect();
            expect(Math.abs(moved.left - from.left)).toBeLessThanOrEqual(1);
            expect(Math.abs(moved.top - from.top)).toBeLessThanOrEqual(1);
        });
        await userEvent.pointer({
            keys: '[/MouseLeft]',
            target,
            coords: {
                clientX: to.left + to.width / 2,
                clientY: to.top + to.height / 2,
            },
        });
        // Three covers in a row, so the fifth cover is in the middle of the second row.
        await expect(args.onReorder).toHaveBeenCalledWith(0, 4);
        await waitFor(() =>
            expect(
                cover('Glass Harbour 1').closest('[role="row"]')
            ).toHaveAttribute('aria-rowindex', '2')
        );
        await waitFor(() => expect(cover('Glass Harbour 1')).toHaveFocus());
    },
});
