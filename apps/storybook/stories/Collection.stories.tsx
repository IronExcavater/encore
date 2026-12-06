import { useState, type ComponentProps, type KeyboardEvent } from 'react';
import { expect, waitFor, within } from 'storybook/test';

import { Play } from '@encore/icons';
import Button from '@encore/ui/Button';
import Card from '@encore/ui/Card';
import Collection from '@encore/ui/Collection';
import ResizeBox from '@encore/ui/ResizeBox';
import Text from '@encore/ui/Text';

import preview from '../.storybook/preview';
import { findScroller, makeReleases, type Release } from './shared';

const meta = preview.meta({
    component: Collection<Release>,
    args: {
        getKey: (release) => release.id,
        scroller: 'own',
    },
    argTypes: {
        items: { control: false },
        getKey: { control: false },
        renderItem: { control: false },
    },
    render: (args) => (
        <div className="h-80 w-80 overflow-hidden rounded-medium border bg-default">
            <Collection {...args} className="h-full" />
        </div>
    ),
});

// The A key adds a song at the top, and Delete removes the focused song, so the list changes under focus.
function GrowingSongs(args: ComponentProps<typeof Collection<Release>>) {
    const [items, setItems] = useState(args.items);
    const changeSongs = (event: KeyboardEvent<HTMLDivElement>) => {
        if (!(event.target instanceof Element)) return;
        const row = event.target.closest('[aria-posinset]');
        const position = Number(row?.getAttribute('aria-posinset'));
        if (event.key === 'Delete' && position) {
            setItems((current) =>
                current.filter((_, index) => index !== position - 1)
            );
        }
        if (event.key !== 'a') return;
        setItems((current) => [
            {
                id: -current.length,
                title: 'Night Bus',
                artist: 'Ada Vale',
                cover: current[0]?.cover ?? '',
                ratio: 1,
            },
            ...current,
        ]);
    };
    return (
        <div
            className="h-80 w-80 overflow-hidden rounded-medium border bg-default"
            onKeyDown={changeSongs}
        >
            <Collection {...args} items={items} className="h-full" />
        </div>
    );
}

/** Ten thousand liked songs scroll in the popup, and only the rows in view are in the page. A new song can arrive at the top. */
export const LikedSongs = meta.story({
    args: {
        'aria-label': 'Liked songs',
        items: makeReleases(10000),
        layout: { type: 'list', itemSize: 56 },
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
                <Button
                    variant="tertiary"
                    icon={<Play aria-hidden />}
                    aria-label={`Play ${release.title}`}
                />
            </div>
        ),
    },
    render: (args) => <GrowingSongs {...args} />,
    play: async ({ canvas, args, userEvent, step }) => {
        const list = canvas.getByRole('list', { name: 'Liked songs' });

        await step('Only the rows in view render', async () => {
            const rows = within(list).getAllByRole('listitem');
            await expect(rows.length).toBeLessThan(20);
            await expect(rows[0]).toHaveAttribute(
                'aria-setsize',
                String(args.items.length)
            );
        });

        await step('A scroll to the end shows the last song', async () => {
            const scroller = findScroller(list);
            scroller.scrollTop = scroller.scrollHeight;
            await waitFor(() =>
                expect(within(list).getByText('Slow Orbit 10000')).toBeVisible()
            );
            await expect(
                within(list).getAllByRole('listitem').length
            ).toBeLessThan(20);
        });

        await step('A focused song keeps focus after a scroll', async () => {
            const scroller = findScroller(list);
            scroller.scrollTop = 0;
            const play = await within(list).findByRole('button', {
                name: 'Play Glass Harbour 1',
            });
            await userEvent.click(play);
            scroller.scrollTop = scroller.scrollHeight;
            await waitFor(() =>
                expect(within(list).getByText('Slow Orbit 10000')).toBeVisible()
            );
            await expect(play).toHaveFocus();
        });

        await step(
            'A new song at the top keeps focus on the focused song',
            async () => {
                await userEvent.keyboard('a');
                await waitFor(() =>
                    expect(
                        within(list).getByRole('button', {
                            name: 'Play Glass Harbour 1',
                        })
                    ).toHaveFocus()
                );
            }
        );

        await step(
            'A removed song gives focus to the song that takes its place',
            async () => {
                await userEvent.keyboard('{Delete}');
                await waitFor(() =>
                    expect(
                        within(list).queryByRole('button', {
                            name: 'Play Glass Harbour 1',
                        })
                    ).not.toBeInTheDocument()
                );
                await waitFor(() =>
                    expect(
                        document.activeElement?.closest('[aria-posinset]')
                    ).toHaveAttribute('aria-posinset', '2')
                );
            }
        );
    },
});

// The W key switches the grid to a wall of covers, so the layout changes while an album keeps focus.
function AlbumPanel(args: ComponentProps<typeof Collection<Release>>) {
    const [isWall, setWall] = useState(false);
    const switchLayout = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key === 'w') setWall((wall) => !wall);
    };
    const layout = isWall
        ? ({ type: 'masonry', lanes: 3, gap: 12, itemSize: 180 } as const)
        : args.layout;
    return (
        <ResizeBox
            data-testid="panel"
            edges={['right']}
            defaultValue={{ width: 432, height: 360 }}
            minSize={{ width: 200 }}
            className="rounded-medium border bg-default"
            onKeyDown={switchLayout}
        >
            <Collection {...args} layout={layout} className="h-90 w-full" />
        </ResizeBox>
    );
}

/** Albums fill as many lanes as the panel holds, and a narrower panel keeps the album at the top in view. */
export const AlbumGrid = meta.story({
    args: {
        'aria-label': 'Albums',
        items: makeReleases(2000),
        layout: {
            type: 'grid',
            minLaneSize: 120,
            gap: 12,
            itemSize: 180,
            measure: true,
        },
        renderItem: (release) => (
            <Card>
                <img
                    src={release.cover}
                    alt=""
                    className="mb-2 aspect-square w-full rounded-small"
                />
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
                <Button
                    variant="tertiary"
                    size="small"
                    icon={<Play aria-hidden />}
                    aria-label={`Play ${release.title}`}
                />
            </Card>
        ),
    },
    render: (args) => <AlbumPanel {...args} />,
    play: async ({ canvas, userEvent, step }) => {
        const list = canvas.getByRole('list', { name: 'Albums' });
        const topOf = (element: Element) => element.getBoundingClientRect().top;

        await step('The width sets the lanes', async () => {
            await waitFor(() => {
                const albums = within(list).getAllByRole('listitem');
                const [first, second, third, fourth] = albums.map(topOf);
                expect(
                    Math.abs((second ?? 0) - (first ?? 0))
                ).toBeLessThanOrEqual(1);
                expect(
                    Math.abs((third ?? 0) - (first ?? 0))
                ).toBeLessThanOrEqual(1);
                expect(fourth).toBeGreaterThan((first ?? 0) + 1);
            });
        });

        await step(
            'A focused album keeps focus when the lanes change',
            async () => {
                const panel = canvas.getByTestId('panel');
                const fifth = within(list).getAllByRole('listitem')[4];
                if (!fifth)
                    throw new Error('The grid shows fewer than five albums.');
                within(fifth).getByRole('button').focus();
                // A style change moves no focus, as the resize handle would.
                const width = panel.style.width;
                panel.style.width = '300px';
                // Two lanes now, so the third album starts a new line.
                await waitFor(() => {
                    const [first, , third] = within(list)
                        .getAllByRole('listitem')
                        .map(topOf);
                    expect(third).toBeGreaterThan((first ?? 0) + 1);
                });
                await waitFor(() =>
                    expect(
                        document.activeElement?.closest('[aria-posinset]')
                    ).toHaveAttribute('aria-posinset', '5')
                );
                panel.style.width = width;
            }
        );

        await step(
            'A focused album keeps focus when the grid becomes a wall',
            async () => {
                const fifth = within(list).getAllByRole('listitem')[4];
                if (!fifth)
                    throw new Error('The grid shows fewer than five albums.');
                within(fifth).getByRole('button').focus();
                await userEvent.keyboard('w');
                await waitFor(() =>
                    expect(list).toHaveAttribute('data-type', 'masonry')
                );
                await waitFor(() =>
                    expect(
                        document.activeElement?.closest('[aria-posinset]')
                    ).toHaveAttribute('aria-posinset', '5')
                );
                await userEvent.keyboard('w');
            }
        );

        await step(
            'A narrower panel keeps the album at the top in view',
            async () => {
                const scroller = findScroller(list);
                scroller.scrollTop = 4000;
                // The album at the top is the first one whose bottom is below the top of the view.
                let top: HTMLElement | undefined;
                await waitFor(() => {
                    const view = scroller.getBoundingClientRect();
                    top = within(list)
                        .getAllByRole('listitem')
                        .find(
                            (album) =>
                                album.getBoundingClientRect().bottom > view.top
                        );
                    expect(top).toBeDefined();
                });
                const position = top?.getAttribute('aria-posinset');

                const handle = canvas.getByRole('separator', {
                    name: 'Resize right',
                });
                handle.focus();
                await userEvent.keyboard('{Shift>}{ArrowLeft>3/}{/Shift}');

                await waitFor(() => {
                    const view = scroller.getBoundingClientRect();
                    const albums = within(list).getAllByRole('listitem');
                    // Two lanes now, so a line holds two albums.
                    expect(topOf(albums[1] ?? list)).toBeCloseTo(
                        topOf(albums[0] ?? list),
                        0
                    );
                    expect(topOf(albums[2] ?? list)).toBeGreaterThan(
                        topOf(albums[0] ?? list) + 1
                    );
                    const album = albums.find(
                        (item) =>
                            item.getAttribute('aria-posinset') === position
                    );
                    const rect = album?.getBoundingClientRect();
                    expect(rect?.bottom).toBeGreaterThan(view.top);
                    expect(rect?.top).toBeLessThan(view.bottom);
                });
            }
        );
    },
});

/** Covers of different shapes stack in three lanes, and each one goes to the lane that is shortest. */
export const CoverWall = meta.story({
    args: {
        'aria-label': 'Covers',
        items: makeReleases(500),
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
    play: async ({ canvas, step }) => {
        const list = canvas.getByRole('list', { name: 'Covers' });
        const cover = (name: string) =>
            within(list).getByRole('img', { name }).getBoundingClientRect();

        await step('The first covers start the three lanes', async () => {
            await waitFor(() => {
                const lefts = new Set(
                    [
                        'Glass Harbour 1',
                        'Paper Satellites 2',
                        'Northern Static 3',
                    ].map((name) => Math.round(cover(name).left))
                );
                expect(lefts.size).toBe(3);
            });
        });

        await step('The next cover goes under the shortest one', async () => {
            // The third cover is the widest shape, so its lane ends first.
            await waitFor(() => {
                const next = cover('Slow Orbit 4');
                const shortest = cover('Northern Static 3');
                expect(Math.abs(next.left - shortest.left)).toBeLessThanOrEqual(
                    1
                );
                expect(next.top).toBeGreaterThan(shortest.bottom);
            });
        });
    },
});

/** A shelf of albums flows across in two rows, and scrolls sideways. */
export const AlbumShelf = meta.story({
    args: {
        'aria-label': 'New releases',
        items: makeReleases(1000),
        layout: {
            type: 'grid',
            orientation: 'horizontal',
            lanes: 2,
            gap: 8,
            itemSize: 120,
        },
        renderItem: (release) => (
            <img
                src={release.cover}
                alt={release.title}
                className="size-full rounded-small object-cover"
            />
        ),
    },
    play: async ({ canvas, step }) => {
        const list = canvas.getByRole('list', { name: 'New releases' });

        await step('Two rows fill the height', async () => {
            const first = within(list).getByRole('img', {
                name: 'Glass Harbour 1',
            });
            const second = within(list).getByRole('img', {
                name: 'Paper Satellites 2',
            });
            await expect(second.getBoundingClientRect().top).toBeGreaterThan(
                first.getBoundingClientRect().bottom
            );
        });

        await step('A scroll to the end shows the last album', async () => {
            const scroller = findScroller(list);
            scroller.scrollLeft = scroller.scrollWidth;
            await waitFor(() =>
                expect(
                    within(list).getByRole('img', { name: 'Slow Orbit 1000' })
                ).toBeVisible()
            );
            await expect(
                within(list).getAllByRole('listitem').length
            ).toBeLessThan(40);
        });
    },
});

/** A playlist page scrolls as a whole, so its header scrolls away and the tracks use the page's scroll. */
export const PlaylistPage = meta.story({
    args: {
        'aria-label': 'Tracks',
        scroller: 'page',
        items: makeReleases(1000),
        layout: { type: 'list', itemSize: 40 },
        renderItem: (release) => (
            <div className="flex h-10 items-center gap-3">
                <Text className="w-10 text-subdued tabular-nums">
                    {release.id}
                </Text>
                <Text maxLines={1}>{release.title}</Text>
            </div>
        ),
    },
    render: (args) => (
        <div className="w-80">
            <Text render={<h1 />} className="mb-4 text-x-large font-bold">
                Late Night Drive
            </Text>
            <Collection {...args} />
        </div>
    ),
    play: async ({ canvas, canvasElement, step }) => {
        const list = canvas.getByRole('list', { name: 'Tracks' });
        const view = canvasElement.ownerDocument.defaultView;

        await step('The page scroll reaches the last track', async () => {
            view?.scrollTo(
                0,
                canvasElement.ownerDocument.documentElement.scrollHeight
            );
            await waitFor(() =>
                expect(within(list).getByText('Slow Orbit 1000')).toBeVisible()
            );
            await expect(
                within(list).getAllByRole('listitem').length
            ).toBeLessThan(60);
            view?.scrollTo(0, 0);
        });
    },
});
