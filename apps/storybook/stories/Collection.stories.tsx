import {
    useRef,
    useState,
    type ComponentProps,
    type KeyboardEvent,
} from 'react';
import { expect, fn, waitFor, within } from 'storybook/test';

import { Ellipsis, Play } from '@encore/icons';
import Button from '@encore/ui/Button';
import Card from '@encore/ui/Card';
import CollectionHandle from '@encore/ui/CollectionHandle';
import Collection, {
    type CollectionActions,
    type CollectionRange,
} from '@encore/ui/Collection';
import ResizeBox from '@encore/ui/ResizeBox';
import Skeleton from '@encore/ui/Skeleton';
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
        <div className="h-80 w-80 overflow-hidden rounded-medium bg-default">
            <Collection {...args} className="h-full" />
        </div>
    ),
});

// The A key adds a song at the top, and Delete removes the focused song, so the list changes under focus.
function GrowingSongs(args: ComponentProps<typeof Collection<Release>>) {
    const [items, setItems] = useState(args.items);
    const changeSongs = (event: KeyboardEvent<HTMLDivElement>) => {
        if (!(event.target instanceof Element)) return;
        // A list has one song in each row.
        const row = event.target.closest('[aria-rowindex]');
        const position = Number(row?.getAttribute('aria-rowindex'));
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
            className="flex h-80 w-80 flex-col overflow-hidden rounded-medium bg-default"
            onKeyDown={changeSongs}
        >
            <Collection {...args} items={items} className="min-h-0 flex-1" />
            <Button className="m-2">Add to playlist</Button>
        </div>
    );
}

/**
 * Ten thousand liked songs scroll in the popup, and only the rows in view are in the page. A person picks songs with
 * the keyboard or the pointer to add them to a playlist, and a new song can arrive at the top.
 */
export const LikedSongs = meta.story({
    args: {
        'aria-label': 'Liked songs',
        selectionMode: 'multiple',
        onValueChange: fn(),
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
                {/* Every third song is not out in this country, so it can't play. */}
                <Button
                    variant="tertiary"
                    icon={<Play aria-hidden />}
                    aria-label={`Play ${release.title}`}
                    disabled={release.id % 3 === 0}
                />
                <Button
                    variant="tertiary"
                    icon={<Ellipsis aria-hidden />}
                    aria-label={`More for ${release.title}`}
                />
            </div>
        ),
    },
    render: (args) => <GrowingSongs {...args} />,
    play: async ({ canvas, args, userEvent, step }) => {
        const list = canvas.getByRole('grid', { name: 'Liked songs' });
        const songs = () => within(list).getAllByRole('gridcell');
        // A song's name starts with its title, then its artist and its Play button.
        const song = (title: string) =>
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

        await step('Tab reaches the first song', async () => {
            await userEvent.tab();
            await expect(songs()[0]).toHaveFocus();
        });

        await step('ArrowDown goes to the next song', async () => {
            await userEvent.keyboard('{ArrowDown}');
            await expect(songs()[1]).toHaveFocus();
        });

        await step('End goes to the last song and shows it', async () => {
            await userEvent.keyboard('{End}');
            await waitFor(() =>
                expect(document.activeElement).toHaveTextContent(
                    'Slow Orbit 10000'
                )
            );
            const view = findScroller(list).getBoundingClientRect();
            const song = document.activeElement?.getBoundingClientRect();
            await expect(song?.bottom).toBeLessThanOrEqual(view.bottom + 1);
        });

        await step(
            'Shift+Tab comes back to the last song, not to its controls',
            async () => {
                await userEvent.tab();
                await expect(
                    canvas.getByRole('button', { name: 'Add to playlist' })
                ).toHaveFocus();
                await userEvent.tab({ shift: true });
                await expect(song('Slow Orbit 10000')).toHaveFocus();
            }
        );

        await step('Home goes back to the first song', async () => {
            await userEvent.keyboard('{Home}');
            await waitFor(() =>
                expect(document.activeElement).toHaveTextContent(
                    'Glass Harbour 1'
                )
            );
            // WebKit can paint the jump a few frames late, so the next steps wait for the top of the list.
            await waitFor(() => expect(findScroller(list).scrollTop).toBe(0));
        });

        await step(
            'Shift+ArrowDown selects from the focused song',
            async () => {
                await userEvent.keyboard(
                    '{Shift>}{ArrowDown}{ArrowDown}{/Shift}'
                );
                await expect(args.onValueChange).toHaveBeenLastCalledWith([
                    1, 2, 3,
                ]);
                // Rows from the End jump can still render, so the songs are found by name.
                await expect(song('Northern Static 3')).toHaveFocus();
                await expect(song('Northern Static 3')).toHaveAttribute(
                    'aria-selected',
                    'true'
                );
                // WebKit can render only the focused row for a frame after the Home jump.
                await waitFor(() =>
                    expect(song('Slow Orbit 4')).toHaveAttribute(
                        'aria-selected',
                        'false'
                    )
                );
            }
        );

        await step('Space takes the focused song away', async () => {
            await userEvent.keyboard(' ');
            await expect(args.onValueChange).toHaveBeenLastCalledWith([1, 2]);
        });

        await step('Enter skips a control that is off', async () => {
            await userEvent.keyboard('{Enter}');
            await expect(
                within(list).getByRole('button', {
                    name: 'More for Northern Static 3',
                })
            ).toHaveFocus();
            await userEvent.keyboard('{Escape}');
        });

        await step('A click with Ctrl adds a song', async () => {
            const fifth = await within(list).findByText('Glass Harbour 5');
            await userEvent.keyboard('{Control>}');
            await userEvent.click(fifth);
            await userEvent.keyboard('{/Control}');
            await expect(args.onValueChange).toHaveBeenLastCalledWith([
                1, 2, 5,
            ]);
        });

        await step(
            'Enter goes into the song, and Escape comes back',
            async () => {
                await userEvent.keyboard('{Enter}');
                await expect(
                    within(list).getByRole('button', {
                        name: 'Play Glass Harbour 5',
                    })
                ).toHaveFocus();
                await userEvent.keyboard('{Escape}');
                await expect(song('Glass Harbour 5')).toHaveFocus();
            }
        );

        await step(
            'Tab leaves the list, and Shift+Tab comes back',
            async () => {
                await userEvent.tab();
                await expect(
                    canvas.getByRole('button', { name: 'Add to playlist' })
                ).toHaveFocus();
                await userEvent.tab({ shift: true });
                await expect(song('Glass Harbour 5')).toHaveFocus();
            }
        );

        await step('A scroll to the end shows the last song', async () => {
            const scroller = findScroller(list);
            scroller.scrollTop = scroller.scrollHeight;
            await waitFor(() =>
                expect(within(list).getByText('Slow Orbit 10000')).toBeVisible()
            );
            await expect(within(list).getAllByRole('row').length).toBeLessThan(
                20
            );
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
                        document.activeElement?.closest('[role="row"]')
                    ).toHaveAttribute('aria-rowindex', '2')
                );
            }
        );

        await step(
            'A range starts from the focused song when its first song is removed',
            async () => {
                await userEvent.keyboard('{Escape}');
                // Space marks Paper Satellites 2 as the start of a range, and Delete removes it.
                await userEvent.keyboard(' {Delete}');
                await waitFor(() =>
                    expect(song('Northern Static 3')).toHaveFocus()
                );
                await userEvent.keyboard('{Shift>}{ArrowDown}{/Shift}');
                await expect(args.onValueChange).toHaveBeenLastCalledWith([
                    3, 4,
                ]);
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
            className="rounded-medium bg-default"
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
        const list = canvas.getByRole('grid', { name: 'Albums' });
        const albums = () => within(list).getAllByRole('gridcell');
        const topOf = (element: Element) => element.getBoundingClientRect().top;
        const playOf = (album: HTMLElement | undefined) => {
            if (!album) throw new Error('The grid shows too few albums.');
            return within(album).getByRole('button');
        };
        // The rows follow a scroll one frame later, so an album counts only when it is in the view.
        const inView = () => {
            const view = findScroller(list).getBoundingClientRect();
            return albums().filter((album) => {
                const rect = album.getBoundingClientRect();
                return rect.bottom > view.top && rect.top < view.bottom;
            });
        };
        const findShownPlay = async (position: number) => {
            let album: HTMLElement | undefined;
            await waitFor(() => {
                album = inView()[position];
                expect(album).toBeDefined();
            });
            return playOf(album);
        };

        await step('The width sets the lanes', async () => {
            await waitFor(() => {
                const [first, second, third, fourth] = albums().map(topOf);
                expect(
                    Math.abs((second ?? 0) - (first ?? 0))
                ).toBeLessThanOrEqual(1);
                expect(
                    Math.abs((third ?? 0) - (first ?? 0))
                ).toBeLessThanOrEqual(1);
                expect(fourth).toBeGreaterThan((first ?? 0) + 1);
            });
        });

        await step('The arrows move across and down the grid', async () => {
            await userEvent.tab();
            await expect(albums()[0]).toHaveFocus();
            await userEvent.keyboard('{ArrowRight}');
            await expect(albums()[1]).toHaveFocus();
            // Three lanes, so the album below is three albums on.
            await userEvent.keyboard('{ArrowDown}');
            await expect(albums()[4]).toHaveFocus();
            await userEvent.keyboard('{End}');
            await expect(albums()[5]).toHaveFocus();
        });

        await step('Ctrl+End goes to the last album', async () => {
            await userEvent.keyboard('{Control>}{End}{/Control}');
            await waitFor(() =>
                expect(document.activeElement).toHaveTextContent(
                    'Slow Orbit 2000'
                )
            );
            await userEvent.keyboard('{Control>}{Home}{/Control}');
            await waitFor(() => expect(albums()[0]).toHaveFocus());
        });

        await step(
            'A focused album keeps focus when the lanes change',
            async () => {
                const panel = canvas.getByTestId('panel');
                const play = await findShownPlay(4);
                const name = play.getAttribute('aria-label') ?? '';
                play.focus();
                // A style change moves no focus, as the resize handle would.
                const width = panel.style.width;
                panel.style.width = '300px';
                // Two lanes now, so the third album starts a new line.
                await waitFor(() => {
                    const [first, , third] = albums().map(topOf);
                    expect(third).toBeGreaterThan((first ?? 0) + 1);
                });
                await waitFor(() =>
                    expect(
                        within(list).getByRole('button', { name })
                    ).toHaveFocus()
                );
                panel.style.width = width;
            }
        );

        await step(
            'A focused album keeps focus when the grid becomes a wall',
            async () => {
                const play = await findShownPlay(4);
                const name = play.getAttribute('aria-label') ?? '';
                play.focus();
                await userEvent.keyboard('w');
                await waitFor(() =>
                    expect(list).toHaveAttribute('data-type', 'masonry')
                );
                await waitFor(() =>
                    expect(
                        within(list).getByRole('button', { name })
                    ).toHaveFocus()
                );
                await userEvent.keyboard('w');
            }
        );

        await step(
            'A narrower panel keeps the album at the top in view',
            async () => {
                const scroller = findScroller(list);
                scroller.scrollTop = 4000;
                // The album at the top is the first one in the view.
                const name =
                    (await findShownPlay(0)).getAttribute('aria-label') ?? '';

                const handle = canvas.getByRole('separator', {
                    name: 'Resize right',
                });
                handle.focus();
                await userEvent.keyboard('{Shift>}{ArrowLeft>3/}{/Shift}');

                await waitFor(() => {
                    const view = scroller.getBoundingClientRect();
                    const shown = albums();
                    // Two lanes now, so a line holds two albums.
                    expect(topOf(shown[1] ?? list)).toBeCloseTo(
                        topOf(shown[0] ?? list),
                        0
                    );
                    expect(topOf(shown[2] ?? list)).toBeGreaterThan(
                        topOf(shown[0] ?? list) + 1
                    );
                    const album = shown.find((item) =>
                        within(item).queryByRole('button', { name })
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
    play: async ({ canvas, userEvent, step }) => {
        const list = canvas.getByRole('grid', { name: 'Covers' });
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

        await step(
            'ArrowDown goes down the lane, and ArrowRight to the next lane',
            async () => {
                const focusedBox = () =>
                    document.activeElement?.getBoundingClientRect() ??
                    new DOMRect();
                await userEvent.tab();
                await expect(document.activeElement).toContainElement(
                    within(list).getByRole('img', { name: 'Glass Harbour 1' })
                );
                const first = focusedBox();
                await userEvent.keyboard('{ArrowDown}');
                await waitFor(() => {
                    const below = focusedBox();
                    expect(
                        Math.abs(below.left - first.left)
                    ).toBeLessThanOrEqual(1);
                    expect(below.top).toBeGreaterThan(first.bottom);
                });
                const below = focusedBox();
                await userEvent.keyboard('{ArrowRight}');
                await waitFor(() =>
                    expect(focusedBox().left).toBeGreaterThan(below.right)
                );
            }
        );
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
    play: async ({ canvas, userEvent, step }) => {
        const list = canvas.getByRole('grid', { name: 'New releases' });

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
                within(list).getAllByRole('gridcell').length
            ).toBeLessThan(40);
        });

        await step(
            'ArrowRight goes along the shelf, and ArrowDown to the second row',
            async () => {
                findScroller(list).scrollLeft = 0;
                const album = (name: string) =>
                    within(list).getByRole('img', { name }).parentElement;
                // The tab stop is the first album in view, so Tab waits for the view to show it.
                await waitFor(() =>
                    expect(album('Glass Harbour 1')).toBeVisible()
                );
                await userEvent.tab();
                await waitFor(() =>
                    expect(album('Glass Harbour 1')).toHaveFocus()
                );
                await userEvent.keyboard('{ArrowDown}');
                await expect(album('Paper Satellites 2')).toHaveFocus();
                await userEvent.keyboard('{ArrowRight}');
                await expect(album('Slow Orbit 4')).toHaveFocus();
            }
        );
    },
});

// The shelf keeps its own order, so a drop moves the album along the shelf.
function OrderedShelf(args: ComponentProps<typeof Collection<Release>>) {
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
        <div className="h-40 w-80 overflow-hidden rounded-medium bg-default">
            <Collection
                {...args}
                items={items}
                onReorder={move}
                className="h-full"
            />
        </div>
    );
}

/** A shelf of pinned albums in one row, in the order a person sets: the albums slide aside to open a gap. */
export const ShelfOrder = meta.story({
    args: {
        'aria-label': 'Pinned albums',
        items: makeReleases(12),
        layout: { orientation: 'horizontal', gap: 8, itemSize: 112 },
        onReorder: fn(),
        renderItem: (release) => (
            <div className="flex size-full flex-col gap-1 p-1">
                <img
                    src={release.cover}
                    alt=""
                    className="aspect-square w-full rounded-small object-cover"
                />
                <div className="flex items-center">
                    <Text
                        render={<p />}
                        maxLines={1}
                        className="min-w-0 flex-1 text-small"
                    >
                        {release.title}
                    </Text>
                    <CollectionHandle aria-label={`Move ${release.title}`} />
                </div>
            </div>
        ),
    },
    render: (args) => <OrderedShelf {...args} />,
    play: async ({ canvas, args, userEvent }) => {
        const list = canvas.getByRole('grid', { name: 'Pinned albums' });
        const leftOf = (title: string) =>
            within(list)
                .getByRole('button', { name: `Move ${title}` })
                .closest('[role="gridcell"]')
                ?.getBoundingClientRect().left ?? Number.NaN;
        const firstLeft = leftOf('Glass Harbour 1');
        await userEvent.tab();
        await userEvent.keyboard('{Enter}');
        await userEvent.keyboard(' ');
        await userEvent.keyboard('{ArrowRight}');
        await waitFor(() =>
            expect(canvas.getByRole('status')).toHaveTextContent(
                'Over position 2 of 12.'
            )
        );
        // The second album slides left into the first place, to open a gap where the first one lands.
        await waitFor(() =>
            expect(
                Math.abs(leftOf('Paper Satellites 2') - firstLeft)
            ).toBeLessThanOrEqual(1)
        );
        await userEvent.keyboard(' ');
        await expect(args.onReorder).toHaveBeenCalledWith(0, 1);
    },
});

/**
 * A playlist page scrolls as a whole, so its header scrolls away and the tracks use the page's scroll. Shift and a
 * click pick a run of tracks.
 */
export const PlaylistPage = meta.story({
    args: {
        'aria-label': 'Tracks',
        scroller: 'page',
        selectionMode: 'multiple',
        onValueChange: fn(),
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
    play: async ({ canvas, canvasElement, args, userEvent, step }) => {
        const list = canvas.getByRole('grid', { name: 'Tracks' });
        const view = canvasElement.ownerDocument.defaultView;

        await step(
            'Shift and a click select from the focused track',
            async () => {
                await userEvent.tab();
                await expect(
                    within(list).getAllByRole('gridcell')[0]
                ).toHaveFocus();
                await userEvent.keyboard('{Shift>}');
                await userEvent.click(
                    within(list).getByText('Northern Static 3')
                );
                await userEvent.keyboard('{/Shift}');
                await expect(args.onValueChange).toHaveBeenLastCalledWith([
                    1, 2, 3,
                ]);
            }
        );

        await step('The page scroll reaches the last track', async () => {
            view?.scrollTo(
                0,
                canvasElement.ownerDocument.documentElement.scrollHeight
            );
            await waitFor(() =>
                expect(within(list).getByText('Slow Orbit 1000')).toBeVisible()
            );
            await expect(within(list).getAllByRole('row').length).toBeLessThan(
                60
            );
            view?.scrollTo(0, 0);
        });
    },
});

// The songs arrive a page at a time, after a short wait like a reply from the network.
function PagedSongs(args: ComponentProps<typeof Collection<Release>>) {
    const [items, setItems] = useState<Release[]>([]);
    const actions = useRef<CollectionActions>(null);
    const loadPage = () => {
        args.onEndReached?.();
        setTimeout(
            () =>
                setItems((current) => args.items.slice(0, current.length + 40)),
            500
        );
    };
    return (
        <div className="flex h-80 w-80 flex-col overflow-hidden rounded-medium bg-default">
            <Collection
                {...args}
                items={items}
                hasMore={items.length < args.items.length}
                onEndReached={loadPage}
                actionsRef={actions}
                className="min-h-0 flex-1"
            />
            <Button
                className="m-2"
                onClick={() => actions.current?.scrollToIndex(0)}
            >
                Back to top
            </Button>
        </div>
    );
}

/**
 * Saved songs load a page at a time as the end of the list comes into view, and placeholders in the shape of a song
 * hold the place of the next page. Nobody knows the total until the last page arrives.
 */
export const SavedTracks = meta.story({
    args: {
        'aria-label': 'Saved songs',
        onEndReached: fn(),
        items: makeReleases(120),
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
            </div>
        ),
        renderPlaceholder: () => (
            <div className="flex h-14 items-center gap-3 px-3">
                <Skeleton>
                    <div className="size-10 rounded-small" />
                </Skeleton>
                <div className="min-w-0 flex-1">
                    <Skeleton>
                        <Text render={<p />} className="font-bold" />
                    </Skeleton>
                    <Skeleton>
                        <Text render={<p />} className="text-small" />
                    </Skeleton>
                </div>
            </div>
        ),
    },
    render: (args) => <PagedSongs {...args} />,
    play: async ({ canvas, args, userEvent, step }) => {
        const list = canvas.getByRole('grid', { name: 'Saved songs' });

        await step('The first page loads as the list opens', async () => {
            await expect(
                await within(list).findByText('Glass Harbour 1')
            ).toBeVisible();
            await expect(list).toHaveAttribute('aria-rowcount', '-1');
        });

        await step('A scroll to the end loads every page', async () => {
            await waitFor(() => {
                const scroller = findScroller(list);
                scroller.scrollTop = scroller.scrollHeight;
                return expect(
                    within(list).getByText('Slow Orbit 120')
                ).toBeVisible();
            });
            await expect(args.onEndReached).toHaveBeenCalledTimes(3);
        });

        await step('The last page leaves no placeholder', async () => {
            await expect(list).toHaveAttribute('aria-rowcount', '120');
            const cells = within(list).getAllByRole('gridcell');
            await expect(
                cells.filter((cell) => cell.getAttribute('aria-busy'))
            ).toHaveLength(0);
        });

        await step('Back to top shows the first song', async () => {
            await userEvent.click(
                canvas.getByRole('button', { name: 'Back to top' })
            );
            await waitFor(() =>
                expect(within(list).getByText('Glass Harbour 1')).toBeVisible()
            );
        });
    },
});

// The header counts the albums in view, and a jump to the end lands on albums that have not loaded yet.
function Discography(args: ComponentProps<typeof Collection<Release>>) {
    const [items, setItems] = useState(() => args.items.slice(0, 12));
    const [shown, setShown] = useState<CollectionRange | null>(null);
    const actions = useRef<CollectionActions>(null);
    const loadPage = () =>
        setTimeout(
            () =>
                setItems((current) => args.items.slice(0, current.length + 12)),
            600
        );
    return (
        <div className="flex h-96 w-80 flex-col gap-2 overflow-hidden rounded-medium bg-default p-2">
            <div className="flex items-center justify-between gap-2">
                <Text render={<p />} className="text-small text-subdued">
                    {shown
                        ? `Albums ${shown.startIndex + 1}–${shown.endIndex + 1} of ${args.items.length}`
                        : ''}
                </Text>
                <Button
                    variant="secondary"
                    size="small"
                    onClick={() =>
                        actions.current?.scrollToIndex(args.items.length - 1)
                    }
                >
                    Go to the oldest
                </Button>
            </div>
            <Collection
                {...args}
                items={items}
                total={args.items.length}
                hasMore={items.length < args.items.length}
                onEndReached={loadPage}
                onVisibleRangeChange={setShown}
                actionsRef={actions}
                className="min-h-0 flex-1"
            />
        </div>
    );
}

/**
 * An artist has sixty albums, so the grid keeps a place for each one from the start, and a placeholder holds each
 * album until its page arrives.
 */
export const ArtistAlbums = meta.story({
    args: {
        'aria-label': 'Albums',
        items: makeReleases(60),
        layout: { type: 'grid', lanes: 3, gap: 8, itemSize: 96 },
        renderItem: (release) => (
            <img
                src={release.cover}
                alt={release.title}
                className="size-full rounded-small object-cover"
            />
        ),
    },
    render: (args) => <Discography {...args} />,
    play: async ({ canvas, userEvent, step }) => {
        const list = canvas.getByRole('grid', { name: 'Albums' });

        await step('The grid has a row for every album', async () => {
            await expect(list).toHaveAttribute('aria-rowcount', '20');
            await expect(
                await canvas.findByText(/^Albums 1–\d+ of 60$/)
            ).toBeVisible();
        });

        await step(
            'A jump to the end shows placeholders, then the albums',
            async () => {
                await userEvent.click(
                    canvas.getByRole('button', { name: 'Go to the oldest' })
                );
                await waitFor(() =>
                    expect(
                        within(list)
                            .getAllByRole('gridcell')
                            .some((cell) => cell.getAttribute('aria-busy'))
                    ).toBe(true)
                );
                await expect(
                    await within(list).findByRole('img', {
                        name: 'Slow Orbit 60',
                    })
                ).toBeVisible();
                await expect(
                    canvas.getByText(/^Albums \d+–60 of 60$/)
                ).toBeVisible();
            }
        );
    },
});

/**
 * An artist's albums group by the year they came out, and the header of the year in view stays at the top while its
 * albums scroll.
 */
export const AlbumsByYear = meta.story({
    args: {
        'aria-label': 'Albums by year',
        items: makeReleases(42),
        // Each year has seven albums, so a year ends on a short line.
        getGroup: (release) => 2026 - Math.floor((release.id - 1) / 7),
        // A large year makes a header taller than the size the grid places it with before it measures it.
        renderGroupHeader: (year) => (
            <Text className="block py-2 text-large">{String(year)}</Text>
        ),
        layout: { type: 'grid', lanes: 3, gap: 8, itemSize: 96 },
        renderItem: (release) => (
            <img
                src={release.cover}
                alt={release.title}
                className="size-full rounded-small object-cover"
            />
        ),
    },
    render: function Render(args) {
        const [isLarge, setLarge] = useState(false);
        return (
            <div className="flex h-96 w-80 flex-col gap-2 overflow-hidden rounded-medium bg-default p-2">
                <Collection
                    {...args}
                    layout={{ ...args.layout, itemSize: isLarge ? 128 : 96 }}
                    className="min-h-0 flex-1"
                />
                <Button
                    variant="secondary"
                    size="small"
                    aria-pressed={isLarge}
                    onClick={() => setLarge((large) => !large)}
                >
                    Larger covers
                </Button>
            </div>
        );
    },
    play: async ({ canvas, userEvent, step }) => {
        const list = canvas.getByRole('grid', { name: 'Albums by year' });
        const album = (name: string) =>
            within(list).getByRole('img', { name }).parentElement;

        await step('Each year starts with a header', async () => {
            await expect(
                within(list).getByRole('rowheader', { name: '2026' })
            ).toBeVisible();
            await expect(list).toHaveAttribute('aria-rowcount', '24');
        });

        await step(
            'ArrowDown goes past a header to the same lane in the next year',
            async () => {
                await userEvent.tab();
                await waitFor(() =>
                    expect(album('Glass Harbour 1')).toHaveFocus()
                );
                await userEvent.keyboard('{ArrowRight}{ArrowRight}');
                await expect(album('Northern Static 3')).toHaveFocus();
                await userEvent.keyboard('{ArrowDown}{ArrowDown}');
                // The last line of 2026 holds one album, so the move goes to it.
                await expect(album('Northern Static 7')).toHaveFocus();
                await userEvent.keyboard('{ArrowDown}');
                await expect(album('Slow Orbit 8')).toHaveFocus();
            }
        );

        await step(
            'The header of the year in view sticks to the top',
            async () => {
                const scroller = findScroller(list);
                scroller.scrollTop = 500;
                await waitFor(() => {
                    const header = within(list)
                        .getByRole('rowheader', { name: '2025' })
                        .closest('[role="row"]');
                    const top = header?.getBoundingClientRect().top ?? 0;
                    return expect(
                        Math.abs(top - scroller.getBoundingClientRect().top)
                    ).toBeLessThanOrEqual(1);
                });
            }
        );

        await step(
            'The header is a pill of glass only as wide as its year',
            async () => {
                const name = within(list).getByRole('rowheader', {
                    name: '2025',
                });
                const pill = name.getBoundingClientRect();
                await expect(pill.width).toBeLessThan(
                    list.getBoundingClientRect().width / 2
                );
                await expect(getComputedStyle(name).backdropFilter).toContain(
                    'blur'
                );
            }
        );

        await step(
            'An album beside the pill still takes the pointer',
            async () => {
                const name = within(list).getByRole('rowheader', {
                    name: '2025',
                });
                const pill = name.getBoundingClientRect();
                const point = document.elementFromPoint(
                    list.getBoundingClientRect().right - 20,
                    pill.top + pill.height / 2
                );
                await expect(point?.closest('[role="row"]')).not.toBe(
                    name.closest('[role="row"]')
                );
            }
        );

        await step(
            'An album that scrolls to the top stops below the header',
            async () => {
                // Focus is on the first album of 2025, so ArrowDown goes to the next line, at the top of the view.
                await userEvent.keyboard('{ArrowDown}');
                const next = album('Northern Static 11');
                await expect(next).toHaveFocus();
                await waitFor(() => {
                    const header = within(list)
                        .getByRole('rowheader', { name: '2025' })
                        .closest('[role="row"]');
                    const bottom = header?.getBoundingClientRect().bottom ?? 0;
                    return expect(
                        next?.getBoundingClientRect().top
                    ).toBeGreaterThanOrEqual(bottom - 1);
                });
            }
        );

        await step(
            'Larger covers keep each year above its albums',
            async () => {
                findScroller(list).scrollTop = 0;
                await userEvent.click(
                    canvas.getByRole('button', { name: 'Larger covers' })
                );
                await waitFor(() => {
                    const header = within(list)
                        .getByRole('rowheader', { name: '2026' })
                        .closest('[role="row"]');
                    const first = album('Glass Harbour 1');
                    expect(first?.getBoundingClientRect().height).toBeCloseTo(
                        128,
                        0
                    );
                    return expect(
                        first?.getBoundingClientRect().top
                    ).toBeGreaterThanOrEqual(
                        (header?.getBoundingClientRect().bottom ?? 0) - 1
                    );
                });
            }
        );
    },
});

/**
 * Recently played albums flow across in two rows, grouped by the day a person played them. Each day's name turns to
 * read along a thin strip, which fades into the albums that scroll under it.
 */
export const RecentlyPlayed = meta.story({
    args: {
        'aria-label': 'Recently played',
        items: makeReleases(30),
        getGroup: (release) => {
            if (release.id <= 6) return 'Today';
            return release.id <= 14 ? 'Yesterday' : 'Last week';
        },
        layout: {
            type: 'grid',
            orientation: 'horizontal',
            lanes: 2,
            gap: 8,
            itemSize: 96,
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
        const list = canvas.getByRole('grid', { name: 'Recently played' });

        await step('Each day takes only the width of its name', async () => {
            const header = within(list)
                .getByRole('rowheader', { name: 'Today' })
                .closest('[role="row"]');
            await expect(header?.getBoundingClientRect().width).toBeLessThan(
                96
            );
        });

        await step(
            "A day's name reads along a thin pill of glass that covers no album",
            async () => {
                const name = within(list).getByRole('rowheader', {
                    name: 'Today',
                });
                const strip = name.closest('[role="row"]')!;
                const box = strip.getBoundingClientRect();
                await expect(box.width).toBeLessThan(40);
                const text = name.getBoundingClientRect();
                await expect(text.height).toBeGreaterThan(text.width);
                await expect(text.height).toBeLessThan(box.height / 2);
                await expect(getComputedStyle(name).backdropFilter).toContain(
                    'blur'
                );
                await expect(getComputedStyle(strip, '::after').content).toBe(
                    'none'
                );
            }
        );

        await step('The albums of today follow their header', async () => {
            const header = within(list)
                .getByRole('rowheader', { name: 'Today' })
                .closest('[role="row"]');
            const first = within(list).getByRole('img', {
                name: 'Glass Harbour 1',
            });
            await expect(
                first.getBoundingClientRect().left -
                    (header?.getBoundingClientRect().right ?? 0)
            ).toBeLessThanOrEqual(9);
        });
    },
});
