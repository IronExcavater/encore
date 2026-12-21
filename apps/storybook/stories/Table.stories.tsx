import { useState } from 'react';
import { expect, fn, waitFor, within } from 'storybook/test';

import { ListPlus, Trash2, User } from '@encore/icons';
import MenuRow from '@encore/ui/MenuRow';
import Separator from '@encore/ui/Separator';
import Table, { type TableColumn, type TableView } from '@encore/ui/Table';
import Text from '@encore/ui/Text';

import preview from '../.storybook/preview';
import { findScroller } from './shared';

type Track = {
    id: string;
    title: string;
    artist: string;
    album: string;
    genre: string;
    seconds: number;
    plays: number;
};

const meta = preview.meta({
    component: Table<Track>,
    args: {
        'aria-label': 'Tracks',
        className: 'h-96 w-[480px]',
        getRowKey: (track: Track) => track.id,
        onViewChange: fn(),
        onSelectedChange: fn(),
        rows: [
            {
                id: 't1',
                title: 'Glass Harbour',
                artist: 'Lumen Fields',
                album: 'Low Tide',
                genre: 'Ambient',
                seconds: 245,
                plays: 1204332,
            },
            {
                id: 't2',
                title: 'Paper Satellites',
                artist: 'The Quiet Hours',
                album: 'Orbit',
                genre: 'Indie',
                seconds: 198,
                plays: 88412,
            },
            {
                id: 't3',
                title: 'Northern Static',
                artist: 'Ödland',
                album: 'Frost Lines',
                genre: 'Electronic',
                seconds: 312,
                plays: 450120,
            },
            {
                id: 't4',
                title: 'Slow Parade',
                artist: 'Lumen Fields',
                album: 'Low Tide',
                genre: 'Ambient',
                seconds: 61,
                plays: 9033,
            },
            {
                id: 't5',
                title: 'Cinder & Rain',
                artist: 'Marlow Kite',
                album: 'Kindling',
                genre: 'Folk',
                seconds: 227,
                plays: 302871,
            },
            {
                id: 't6',
                title: 'Night Bus 14',
                artist: 'The Quiet Hours',
                album: 'Orbit',
                genre: 'Indie',
                seconds: 263,
                plays: 77140,
            },
            {
                id: 't7',
                title: 'Copper Sky',
                artist: 'Marlow Kite',
                album: 'Kindling',
                genre: 'Folk',
                seconds: 184,
                plays: 12650,
            },
            {
                id: 't8',
                title: 'Wireframe',
                artist: 'Ödland',
                album: 'Frost Lines',
                genre: 'Electronic',
                seconds: 401,
                plays: 598003,
            },
            {
                id: 't9',
                title: 'Harbour Lights',
                artist: 'Sela Moon',
                album: 'Shoreline',
                genre: 'Ambient',
                seconds: 290,
                plays: 41877,
            },
            {
                id: 't10',
                title: 'Last Ferry Home',
                artist: 'Sela Moon',
                album: 'Shoreline',
                genre: 'Folk',
                seconds: 215,
                plays: 23590,
            },
        ],
        columns: [
            {
                id: 'title',
                header: 'Title',
                value: (track: Track) => track.title,
                rowHeader: true,
                hideable: false,
                filter: 'text',
                minWidth: 120,
            },
            {
                id: 'artist',
                header: 'Artist',
                value: (track: Track) => track.artist,
                filter: 'text',
                width: 140,
            },
            {
                id: 'album',
                header: 'Album',
                value: (track: Track) => track.album,
                width: 140,
            },
            {
                id: 'genre',
                header: 'Genre',
                value: (track: Track) => track.genre,
                filter: 'options',
            },
            {
                id: 'plays',
                header: 'Plays',
                value: (track: Track) => track.plays,
                cell: (track: Track) => (
                    <Text inline>{track.plays.toLocaleString('en')}</Text>
                ),
                align: 'end',
                searchable: false,
            },
            {
                id: 'time',
                header: 'Time',
                value: (track: Track) => track.seconds,
                cell: (track: Track) => (
                    <Text inline>
                        {`${Math.floor(track.seconds / 60)}:${String(track.seconds % 60).padStart(2, '0')}`}
                    </Text>
                ),
                align: 'end',
                searchable: false,
            },
        ] satisfies TableColumn<Track>[],
    },
});

const readTitles = (canvasElement: HTMLElement) =>
    within(canvasElement)
        .getAllByRole('rowheader')
        .map((cell) => cell.textContent);

/**
 * A playlist in the side panel: numbered rows that sort, a search, a checkbox on each row, a menu at the end of
 * each row, and the track that plays pinned to the top.
 */
export const PlaylistTracks = meta.story({
    args: {
        numbered: true,
        searchable: true,
        selectable: true,
        searchLabel: 'Search the playlist',
        defaultView: {
            pinned: { start: ['title'] },
            pinnedRows: { top: ['t5'] },
        },
        renderRowMenu: () => (
            <>
                <MenuRow icon={<ListPlus />}>Add to queue</MenuRow>
                <MenuRow icon={<User />}>Go to artist</MenuRow>
                <Separator />
                <MenuRow icon={<Trash2 />} tone="negative">
                    Remove from the playlist
                </MenuRow>
            </>
        ),
    },
    play: async ({ args, canvas, canvasElement, userEvent, step }) => {
        const page = within(canvasElement.ownerDocument.body);
        const time = canvas.getByRole('columnheader', { name: 'Time' });

        await step(
            'The options column has a shadow over the columns under it, but no line',
            async () => {
                const options = canvas
                    .getByRole('button', { name: 'Columns' })
                    .closest('th');
                if (!options) throw new Error('The options header is missing');
                // The columns run past the region, so the pinned options column casts its shadow.
                await waitFor(() =>
                    expect(getComputedStyle(options).boxShadow).toMatch(
                        /rgba\(0, 0, 0/
                    )
                );
                await expect(getComputedStyle(options).boxShadow).not.toMatch(
                    /inset/
                );
            }
        );

        await step(
            'The rows scroll under the library bar, and the header stays in view',
            async () => {
                const region = canvas.getByRole('region', { name: 'Tracks' });
                // A ScrollArea hides the browser's bar, so its viewport has no bar width.
                await expect(getComputedStyle(region).scrollbarWidth).toBe(
                    'none'
                );
                const top = time.getBoundingClientRect().top;
                region.scrollTop = 200;
                await waitFor(() =>
                    expect(
                        Math.abs(time.getBoundingClientRect().top - top)
                    ).toBeLessThanOrEqual(1)
                );
                region.scrollTop = 0;
                // A pinned column is sticky, so the bar must sit over it to take a drag.
                const box = region.getBoundingClientRect();
                const hit = canvasElement.ownerDocument.elementFromPoint(
                    box.right - 4,
                    box.top + box.height / 2
                );
                await expect(hit?.closest('td, th')).toBeNull();
            }
        );

        await step(
            'A pinned column casts a shadow only while rows scroll under it',
            async () => {
                const region = canvas.getByRole('region', { name: 'Tracks' });
                const title = canvas.getByRole('columnheader', {
                    name: 'Title',
                });
                const rest = getComputedStyle(title).boxShadow;
                region.scrollLeft = 80;
                await waitFor(() =>
                    expect(getComputedStyle(title).boxShadow).not.toBe(rest)
                );
                region.scrollLeft = 0;
                await waitFor(() =>
                    expect(getComputedStyle(title).boxShadow).toBe(rest)
                );
            }
        );

        await step('A header sorts the rows up, then down', async () => {
            await userEvent.click(canvas.getByRole('button', { name: 'Time' }));
            await expect(time).toHaveAttribute('aria-sort', 'ascending');
            await expect(readTitles(canvasElement).slice(0, 3)).toEqual([
                'Cinder & Rain',
                'Slow Parade',
                'Copper Sky',
            ]);
            await waitFor(() =>
                expect(canvas.getByRole('status')).toHaveTextContent(
                    'Sorted by Time, ascending'
                )
            );
            await userEvent.click(canvas.getByRole('button', { name: 'Time' }));
            await expect(time).toHaveAttribute('aria-sort', 'descending');
            await expect(readTitles(canvasElement)[1]).toBe('Wireframe');
        });

        await step(
            'The search finds rows by any column and keeps the pinned row',
            async () => {
                await userEvent.type(
                    canvas.getByRole('textbox', {
                        name: 'Search the playlist',
                    }),
                    'lumen'
                );
                await waitFor(() =>
                    expect(readTitles(canvasElement)).toEqual([
                        'Cinder & Rain',
                        'Glass Harbour',
                        'Slow Parade',
                    ])
                );
                await expect(canvas.getByRole('status')).toHaveTextContent(
                    '2 rows'
                );
            }
        );

        await step('A checkbox selects a row', async () => {
            const checkbox = canvas.getByRole('checkbox', {
                name: 'Select Glass Harbour',
            });
            // A number of two digits reaches under the checkbox, so each row's checkbox takes clicks on its whole box.
            const rows = canvas.getAllByRole('checkbox', {
                name: /^Select (?!all)/,
            });
            for (const each of rows) {
                // Focus in the row swaps its number for its controls, as a pointer does, and the check waits for the fade.
                each.focus();
                const cell = each.closest('td')!;
                await waitFor(() =>
                    expect(cell.getAnimations({ subtree: true })).toHaveLength(
                        0
                    )
                );
                const box = each.getBoundingClientRect();
                const hit = document.elementFromPoint(
                    box.right - 1,
                    box.top + box.height / 2
                );
                await expect(each.contains(hit)).toBe(true);
            }
            await userEvent.click(checkbox);
            await expect(args.onSelectedChange).toHaveBeenLastCalledWith([
                't1',
            ]);
        });

        await step(
            'The header checkbox selects every row in view',
            async () => {
                const all = canvas.getByRole('checkbox', {
                    name: 'Select all rows',
                });
                await expect(all).toHaveAttribute('aria-checked', 'mixed');
                await userEvent.click(all);
                await expect(args.onSelectedChange).toHaveBeenLastCalledWith([
                    't5',
                    't1',
                    't4',
                ]);
            }
        );

        await step('The row menu opens the actions of its row', async () => {
            await userEvent.click(
                canvas.getByRole('button', {
                    name: 'More options for Glass Harbour',
                })
            );
            // The menu fades in, so each check of its visibility waits for the fade.
            const action = await page.findByRole('menuitem', {
                name: 'Add to queue',
            });
            await waitFor(() => expect(action).toBeVisible());
            await userEvent.keyboard('{Escape}');
            await waitFor(() => expect(page.queryByRole('menu')).toBeNull());
        });

        await step(
            'A right click opens the menu of the row or the column under the pointer',
            async () => {
                await userEvent.pointer({
                    keys: '[MouseRight]',
                    target: canvas.getByRole('rowheader', {
                        name: 'Glass Harbour',
                    }),
                });
                const action = await page.findByRole('menuitem', {
                    name: 'Go to artist',
                });
                await waitFor(() => expect(action).toBeVisible());
                await userEvent.keyboard('{Escape}');
                await waitFor(() =>
                    expect(page.queryByRole('menu')).toBeNull()
                );
                await userEvent.pointer({
                    keys: '[MouseRight]',
                    target: canvas.getByRole('columnheader', { name: 'Album' }),
                });
                const sort = await page.findByRole('menuitem', {
                    name: 'Sort ascending',
                });
                await waitFor(() => expect(sort).toBeVisible());
                await userEvent.keyboard('{Escape}');
                await waitFor(() =>
                    expect(page.queryByRole('menu')).toBeNull()
                );
            }
        );

        await step(
            'The sort row steps through ascending, descending and off, and the menu stays open',
            async () => {
                const album = canvas.getByRole('columnheader', {
                    name: 'Album',
                });
                await userEvent.click(
                    canvas.getByRole('button', { name: 'Album options' })
                );
                const sort = await page.findByRole('menuitem', {
                    name: 'Sort ascending',
                });
                await waitFor(() => expect(sort).toBeVisible());
                await expect(
                    page.queryByRole('menuitem', { name: 'Columns' })
                ).toBeNull();
                await userEvent.click(sort);
                await waitFor(() =>
                    expect(album).toHaveAttribute('aria-sort', 'ascending')
                );
                await expect(sort).toHaveAccessibleName('Sort descending');
                await userEvent.click(sort);
                await waitFor(() =>
                    expect(album).toHaveAttribute('aria-sort', 'descending')
                );
                await expect(sort).toHaveAccessibleName('Clear sort');
                await userEvent.click(sort);
                await waitFor(() =>
                    expect(album).not.toHaveAttribute('aria-sort')
                );
                await expect(sort).toHaveAccessibleName('Sort ascending');
                await expect(page.getByRole('menu')).toBeVisible();
                await userEvent.keyboard('{Escape}');
                await waitFor(() =>
                    expect(page.queryByRole('menu')).toBeNull()
                );
            }
        );

        await step(
            'The Columns button in the options header hides and shows a column',
            async () => {
                await userEvent.click(
                    canvas.getByRole('button', { name: 'Columns' })
                );
                const genre = await page.findByRole('menuitemcheckbox', {
                    name: 'Genre',
                });
                await waitFor(() => expect(genre).toBeVisible());
                await userEvent.click(genre);
                await waitFor(() =>
                    expect(
                        canvas.queryByRole('columnheader', { name: 'Genre' })
                    ).toBeNull()
                );
                await userEvent.click(genre);
                await waitFor(() =>
                    expect(
                        canvas.getByRole('columnheader', { name: 'Genre' })
                    ).toBeInTheDocument()
                );
                await userEvent.keyboard('{Escape}');
                await waitFor(() =>
                    expect(page.queryByRole('menu')).toBeNull()
                );
            }
        );
    },
});

/** A library a person arranges from the header menus: columns move, pin, hide, come back and resize. */
export const ArrangeColumns = meta.story({
    render: function Render(args) {
        const [view, setView] = useState<TableView>({});
        return (
            <Table
                {...args}
                view={view}
                onViewChange={(next) => {
                    setView(next);
                    args.onViewChange?.(next);
                }}
            />
        );
    },
    play: async ({ canvas, canvasElement, userEvent, step }) => {
        const page = within(canvasElement.ownerDocument.body);
        const readHeaders = () =>
            canvas
                .getAllByRole('columnheader')
                .map((header) => header.textContent);
        const openMenu = async (name: string) => {
            // A menu stays in the page until it fades out, so findByRole can return the last menu.
            await waitFor(() => expect(page.queryByRole('menu')).toBeNull());
            await userEvent.click(
                canvas.getByRole('button', { name: `${name} options` })
            );
            const menu = await page.findByRole('menu');
            // The menu takes focus as it opens, which can come after a focus that the test moves too early.
            await waitFor(() =>
                expect(menu.contains(menu.ownerDocument.activeElement)).toBe(
                    true
                )
            );
            return menu;
        };
        // A level fades in and takes no pointer until then, so the keys open it as a keyboard user does.
        const openSubmenu = async (
            row: string,
            role: 'menuitemradio' | 'menuitemcheckbox',
            first: string
        ) => {
            page.getByRole('menuitem', { name: row }).focus();
            await userEvent.keyboard('{ArrowRight}');
            await waitFor(() =>
                expect(page.getByRole(role, { name: first })).toHaveFocus()
            );
        };

        await step(
            'A column with no width fits its widest cell, and its header keeps room for its label',
            async () => {
                for (const name of ['Genre', 'Plays', 'Time']) {
                    const header = canvas.getByRole('columnheader', { name });
                    await expect(
                        header.getBoundingClientRect().width
                    ).toBeLessThan(160);
                    const label = within(header).getByText(name);
                    await expect(label.scrollWidth).toBeLessThanOrEqual(
                        label.clientWidth
                    );
                    const index = (header as HTMLTableCellElement).cellIndex;
                    const cells = canvas
                        .getAllByRole('cell')
                        .filter(
                            (cell) =>
                                (cell as HTMLTableCellElement).cellIndex ===
                                index
                        );
                    for (const cell of cells) {
                        await expect(cell.scrollWidth).toBeLessThanOrEqual(
                            cell.clientWidth
                        );
                    }
                }
            }
        );

        await step(
            'A drag moves a column, and the columns between slide aside',
            async () => {
                // dnd-kit captures the pointer on the body, which Firefox refuses for a pointer that userEvent makes.
                document.body.setPointerCapture = () => {};
                const header = (name: string) =>
                    canvas.getByRole('columnheader', { name });
                const artist = header('Artist').getBoundingClientRect();
                const album = header('Album').getBoundingClientRect();
                const albumCell = canvas
                    .getAllByRole('cell', { name: 'Low Tide' })[0]!
                    .getBoundingClientRect();
                const y = album.top + album.height / 2;
                await userEvent.pointer({
                    keys: '[MouseLeft>]',
                    target: header('Album'),
                    coords: {
                        clientX: album.left + album.width / 2,
                        clientY: y,
                    },
                });
                await userEvent.pointer({
                    target: header('Album'),
                    coords: {
                        clientX: album.left + album.width / 2 - 10,
                        clientY: y,
                    },
                });
                // The pointer passes the middle of Artist, so Album lands before it.
                await userEvent.pointer({
                    target: header('Artist'),
                    coords: {
                        clientX: artist.left + artist.width / 2 - 5,
                        clientY: y,
                    },
                });
                await waitFor(() => {
                    const moved = header('Artist').getBoundingClientRect();
                    expect(
                        Math.abs(moved.right - album.right)
                    ).toBeLessThanOrEqual(1);
                    const cell = canvas
                        .getAllByRole('cell', { name: 'Lumen Fields' })[0]!
                        .getBoundingClientRect();
                    expect(
                        Math.abs(cell.right - albumCell.right)
                    ).toBeLessThanOrEqual(1);
                });
                await userEvent.pointer({
                    keys: '[/MouseLeft]',
                    target: header('Artist'),
                    coords: {
                        clientX: artist.left + artist.width / 2 - 5,
                        clientY: y,
                    },
                });
                await waitFor(() =>
                    expect(readHeaders().slice(0, 3)).toEqual([
                        'Title',
                        'Album',
                        'Artist',
                    ])
                );
            }
        );

        await step(
            'The move and pin actions sit side by side in one strip',
            async () => {
                await openMenu('Album');
                const strip = page.getByRole('group', {
                    name: 'Column actions',
                });
                const rows = within(strip).getAllByRole('menuitem');
                await expect(rows.map((row) => row.textContent).sort()).toEqual(
                    ['Move left', 'Move right', 'Pin column']
                );
                const tops = rows.map((row) =>
                    row.getBoundingClientRect().top.toFixed(0)
                );
                await expect(new Set(tops).size).toBe(1);
                await userEvent.keyboard('{Escape}');
            }
        );

        await step(
            'Move right puts the column after the next one',
            async () => {
                await openMenu('Album');
                await userEvent.click(
                    page.getByRole('menuitem', { name: 'Move right' })
                );
                await waitFor(() =>
                    expect(readHeaders().slice(0, 3)).toEqual([
                        'Title',
                        'Artist',
                        'Album',
                    ])
                );
            }
        );

        await step(
            'Pin column puts the column first, and Unpin column lets it go',
            async () => {
                await openMenu('Genre');
                await userEvent.click(
                    page.getByRole('menuitem', { name: 'Pin column' })
                );
                await waitFor(() => expect(readHeaders()[0]).toBe('Genre'));
                const genre = canvas.getByRole('columnheader', {
                    name: 'Genre',
                });
                await expect(genre).toHaveAccessibleDescription('Pinned');
                await expect(getComputedStyle(genre).backgroundColor).not.toBe(
                    getComputedStyle(
                        canvas.getByRole('columnheader', { name: 'Plays' })
                    ).backgroundColor
                );

                await openMenu('Genre');
                await expect(
                    page.queryByRole('menuitem', { name: 'Pin column' })
                ).toBeNull();
                await userEvent.click(
                    page.getByRole('menuitem', { name: 'Unpin column' })
                );
                await waitFor(() =>
                    expect(
                        canvas.getByRole('columnheader', { name: 'Genre' })
                    ).not.toHaveAccessibleDescription('Pinned')
                );
            }
        );

        await step(
            'Hide column removes it and keeps focus in the table',
            async () => {
                await openMenu('Album');
                await userEvent.click(
                    page.getByRole('menuitem', { name: 'Hide column' })
                );
                await waitFor(() =>
                    expect(readHeaders()).not.toContain('Album')
                );
                await waitFor(() =>
                    expect(
                        canvas.getByRole('region', { name: 'Tracks' })
                    ).toHaveFocus()
                );
            }
        );

        await step('Columns shows a hidden column again', async () => {
            await openMenu('Title');
            // Title can't hide, so the level opens on the first row that can change.
            await openSubmenu('Columns', 'menuitemcheckbox', 'Artist');
            await userEvent.keyboard('{ArrowDown}');
            await waitFor(() =>
                expect(
                    page.getByRole('menuitemcheckbox', { name: 'Album' })
                ).toHaveFocus()
            );
            await userEvent.keyboard('{Enter}');
            await waitFor(() => expect(readHeaders()).toContain('Album'));
            await userEvent.keyboard('{Escape}{Escape}');
            await waitFor(() => expect(page.queryByRole('menu')).toBeNull());
        });

        await step('The arrow keys resize a column', async () => {
            const handle = canvas.getByRole('separator', {
                name: 'Resize Artist',
            });
            const width = Number(handle.getAttribute('aria-valuenow'));
            handle.focus();
            await userEvent.keyboard('{ArrowRight}');
            await expect(handle).toHaveAttribute(
                'aria-valuenow',
                String(width + 8)
            );
            await userEvent.keyboard('{Shift>}{ArrowLeft}{/Shift}');
            await expect(handle).toHaveAttribute(
                'aria-valuenow',
                String(width - 32)
            );
            const drawn = canvas
                .getByRole('columnheader', { name: 'Artist' })
                .getBoundingClientRect().width;
            await expect(Math.abs(drawn - (width - 32))).toBeLessThanOrEqual(1);
        });

        await step(
            'Fit to content gives a resized column the width of its content',
            async () => {
                const header = canvas.getByRole('columnheader', {
                    name: 'Artist',
                });
                const resized = header.getBoundingClientRect().width;
                await openMenu('Artist');
                await userEvent.click(
                    page.getByRole('menuitem', { name: 'Fit to content' })
                );
                // The menu fades out, and the axe check at the end runs only once it is gone.
                await waitFor(() =>
                    expect(page.queryByRole('menu')).toBeNull()
                );
                await waitFor(() =>
                    expect(
                        header.getBoundingClientRect().width
                    ).toBeGreaterThan(resized + 1)
                );
                const index = (header as HTMLTableCellElement).cellIndex;
                const cells = canvas
                    .getAllByRole('cell')
                    .filter(
                        (cell) =>
                            (cell as HTMLTableCellElement).cellIndex === index
                    );
                for (const cell of cells) {
                    await expect(cell.scrollWidth).toBeLessThanOrEqual(
                        cell.clientWidth
                    );
                }
            }
        );

        await step(
            'A double click on the handle fits the column too',
            async () => {
                const header = canvas.getByRole('columnheader', {
                    name: 'Artist',
                });
                const handle = canvas.getByRole('separator', {
                    name: 'Resize Artist',
                });
                const fitted = header.getBoundingClientRect().width;
                handle.focus();
                await userEvent.keyboard(
                    '{Shift>}{ArrowLeft}{ArrowLeft}{/Shift}'
                );
                await waitFor(() =>
                    expect(header.getBoundingClientRect().width).toBeLessThan(
                        fitted - 1
                    )
                );
                // Firefox refuses pointer capture for a pointer that userEvent makes.
                handle.setPointerCapture = () => {};
                await userEvent.dblClick(handle);
                await waitFor(() =>
                    expect(
                        Math.abs(header.getBoundingClientRect().width - fitted)
                    ).toBeLessThanOrEqual(1)
                );
            }
        );

        await step(
            'A pinned column wider than half the table scrolls with the others, and stays put again once it is narrower',
            async () => {
                const region = canvas.getByRole('region', { name: 'Tracks' });
                await openMenu('Artist');
                await userEvent.click(
                    page.getByRole('menuitem', { name: 'Pin column' })
                );
                const header = canvas.getByRole('columnheader', {
                    name: 'Artist',
                });
                await waitFor(() =>
                    expect(header).toHaveAccessibleDescription('Pinned')
                );
                const handle = canvas.getByRole('separator', {
                    name: 'Resize Artist',
                });
                const narrow = header.getBoundingClientRect().width;
                handle.focus();
                while (
                    header.getBoundingClientRect().width <=
                    region.clientWidth / 2
                ) {
                    await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}');
                }
                const left = header.getBoundingClientRect().left;
                region.scrollLeft = 120;
                await waitFor(() =>
                    expect(header.getBoundingClientRect().left).toBeLessThan(
                        left - 100
                    )
                );
                await expect(header).toHaveAccessibleDescription('Pinned');

                region.scrollLeft = 0;
                while (header.getBoundingClientRect().width > narrow + 1) {
                    await userEvent.keyboard('{Shift>}{ArrowLeft}{/Shift}');
                }
                region.scrollLeft = 120;
                await waitFor(() =>
                    expect(
                        Math.abs(header.getBoundingClientRect().left - left)
                    ).toBeLessThanOrEqual(1)
                );
                region.scrollLeft = 0;
            }
        );

        await step(
            'The column that fills the space has no handle',
            async () => {
                await expect(
                    canvas.queryByRole('separator', { name: 'Resize Title' })
                ).not.toBeInTheDocument();
            }
        );
    },
});

/** Listening history in the popup: small rows, and a filter in each column menu that filters by text or by a value. */
export const FilterHistory = meta.story({
    args: {
        size: 'small',
        filterable: true,
        className: 'h-80 w-[360px]',
        empty: 'No tracks match the filters',
        defaultView: {
            hidden: ['album', 'plays'],
            pinned: { start: ['title'] },
        },
    },
    play: async ({ canvas, canvasElement, userEvent, step }) => {
        const page = within(canvasElement.ownerDocument.body);
        const header = (name: string) =>
            canvas.getByRole('columnheader', { name });
        const openFilter = async (column: string) => {
            await userEvent.click(
                canvas.getByRole('button', { name: `${column} options` })
            );
            await userEvent.click(
                await page.findByRole('menuitem', { name: 'Filter' })
            );
        };

        await step(
            'The column menu holds the filter, so the header has one button',
            async () => {
                await expect(
                    canvas.queryByRole('button', { name: /^Filter / })
                ).toBeNull();
            }
        );

        await step(
            'An options filter keeps the rows with its value, and the header shows the value',
            async () => {
                await userEvent.click(
                    canvas.getByRole('button', { name: 'Genre options' })
                );
                await waitFor(() =>
                    expect(page.getByRole('menu')).toContainElement(
                        document.activeElement as HTMLElement
                    )
                );
                await userEvent.keyboard('{Home}');
                await waitFor(() =>
                    expect(
                        page.getByRole('menuitem', { name: 'Filter' })
                    ).toHaveFocus()
                );
                // A level that a pointer opens blocks the synthetic pointer, so the keys open the values.
                await userEvent.keyboard('{ArrowRight}');
                await waitFor(() =>
                    expect(
                        page.getByRole('menu', { name: 'Filter' })
                    ).toContainElement(document.activeElement as HTMLElement)
                );
                await userEvent.click(
                    await page.findByRole('menuitemradio', { name: 'Folk' })
                );
                await waitFor(() =>
                    expect(readTitles(canvasElement)).toEqual([
                        'Cinder & Rain',
                        'Copper Sky',
                        'Last Ferry Home',
                    ])
                );
                await waitFor(() =>
                    expect(page.queryByRole('menu')).toBeNull()
                );
                await expect(
                    within(header('Genre')).getByText('Folk')
                ).toBeVisible();
                await expect(header('Genre')).toHaveAccessibleDescription(
                    'Filtered by Folk'
                );
            }
        );

        await step(
            'A text filter turns the header into a field, and Escape gives the header back',
            async () => {
                await openFilter('Artist');
                const field = await canvas.findByRole('textbox', {
                    name: 'Filter Artist',
                });
                // The field takes focus as the menu leaves the page, after its closing motion.
                await waitFor(() => expect(field).toHaveFocus());
                await userEvent.type(field, 'kite');
                await waitFor(() =>
                    expect(readTitles(canvasElement)).toEqual([
                        'Cinder & Rain',
                        'Copper Sky',
                    ])
                );
                await userEvent.keyboard('{Escape}');
                await waitFor(() =>
                    expect(
                        canvas.queryByRole('textbox', { name: 'Filter Artist' })
                    ).toBeNull()
                );
                await expect(
                    within(header('Artist')).getByText('kite')
                ).toBeVisible();
                await expect(
                    canvas.getByRole('button', { name: 'Artist options' })
                ).toHaveFocus();
            }
        );

        await step(
            'The field fills the header, with its clear button and focus ring inside',
            async () => {
                await openFilter('Artist');
                const field = await canvas.findByRole('textbox', {
                    name: 'Filter Artist',
                });
                await waitFor(() => expect(field).toHaveFocus());
                const cell = header('Artist').getBoundingClientRect();
                const box = field.closest('[data-part="box"]');
                const clear = canvas.getByRole('button', {
                    name: 'Clear Filter Artist',
                });
                await expect(box).not.toBeNull();
                if (!box) return;
                const area = box.getBoundingClientRect();
                const { outlineWidth, outlineOffset } = getComputedStyle(box);
                const ring =
                    parseFloat(outlineWidth) + parseFloat(outlineOffset);
                // The header's padding is 8px on each side, and the field takes the rest.
                await expect(
                    Math.abs(area.width - (cell.width - 16))
                ).toBeLessThanOrEqual(1);
                await expect(
                    clear.getBoundingClientRect().right
                ).toBeLessThanOrEqual(area.right + 1);
                await expect(area.top - ring).toBeGreaterThanOrEqual(
                    cell.top - 0.5
                );
                await expect(area.bottom + ring).toBeLessThanOrEqual(
                    cell.bottom + 0.5
                );
            }
        );

        await step(
            'An empty field stays open while a person types a new value',
            async () => {
                const field = canvas.getByRole('textbox', {
                    name: 'Filter Artist',
                });
                await userEvent.clear(field);
                await expect(field).toHaveFocus();
                await expect(readTitles(canvasElement)).toHaveLength(3);
                await userEvent.type(field, 'kite');
                await waitFor(() =>
                    expect(readTitles(canvasElement)).toEqual([
                        'Cinder & Rain',
                        'Copper Sky',
                    ])
                );
                await userEvent.keyboard('{Escape}');
                await waitFor(() =>
                    expect(
                        canvas.queryByRole('textbox', { name: 'Filter Artist' })
                    ).toBeNull()
                );
            }
        );

        await step('An empty field closes when focus leaves it', async () => {
            await openFilter('Title');
            await waitFor(() =>
                expect(
                    canvas.getByRole('textbox', { name: 'Filter Title' })
                ).toHaveFocus()
            );
            await userEvent.tab();
            await waitFor(() =>
                expect(
                    canvas.queryByRole('textbox', { name: 'Filter Title' })
                ).toBeNull()
            );
            await expect(
                within(header('Title')).getByText('Title')
            ).toBeVisible();
        });

        await step(
            'The narrowest header still holds its value and buttons after a filter',
            async () => {
                canvas
                    .getByRole('separator', { name: 'Resize Artist' })
                    .focus();
                await userEvent.keyboard('{Home}');
                const value = within(header('Artist')).getByText('kite');
                await waitFor(() =>
                    expect(value.scrollWidth).toBeLessThanOrEqual(
                        value.clientWidth + 1
                    )
                );
            }
        );

        await step(
            'The filter of a pinned column stays in view as the table scrolls',
            async () => {
                const region = canvas.getByRole('region', { name: 'Tracks' });
                await openFilter('Title');
                const field = await canvas.findByRole('textbox', {
                    name: 'Filter Title',
                });
                region.scrollLeft = region.scrollWidth;
                await waitFor(() =>
                    expect(region.scrollLeft).toBeGreaterThan(0)
                );
                await expect(
                    field.getBoundingClientRect().left
                ).toBeGreaterThanOrEqual(
                    region.getBoundingClientRect().left - 1
                );
            }
        );

        await step('No match shows the empty text', async () => {
            await userEvent.type(
                canvas.getByRole('textbox', { name: 'Filter Title' }),
                'zzz'
            );
            await expect(
                await canvas.findByText('No tracks match the filters')
            ).toBeVisible();
        });

        await step('Clearing a text filter gives the label back', async () => {
            const field = canvas.getByRole('textbox', { name: 'Filter Title' });
            await userEvent.click(
                canvas.getByRole('button', { name: 'Clear Filter Title' })
            );
            // Clear starts the value over, so the field keeps focus until Escape.
            await expect(field).toHaveValue('');
            await expect(field).toHaveFocus();
            await userEvent.keyboard('{Escape}');
            await waitFor(() =>
                expect(
                    canvas.queryByRole('textbox', { name: 'Filter Title' })
                ).toBeNull()
            );
            await expect(
                within(header('Title')).getByText('Title')
            ).toBeVisible();
            await expect(header('Title')).not.toHaveAccessibleDescription(
                /Filtered/
            );
        });
    },
});

/**
 * A playlist that a person puts in order: a drag or the keys on a row's handle move the row, until a column sorts the
 * rows. The number, the handle and the checkbox share the first column.
 */
export const PlaylistOrder = meta.story({
    args: { size: 'small', numbered: true, selectable: true, onReorder: fn() },
    render: function Render(args) {
        const [rows, setRows] = useState(args.rows);
        const move = (from: number, to: number) => {
            args.onReorder?.(from, to);
            setRows((current) => {
                const next = [...current];
                const [row] = next.splice(from, 1);
                if (row) next.splice(to, 0, row);
                return next;
            });
        };
        return <Table {...args} rows={rows} onReorder={move} />;
    },
    play: async ({ args, canvas, canvasElement, step, userEvent }) => {
        const page = within(canvasElement.ownerDocument.body);
        const boxOf = (name: string) =>
            canvas.getByRole('rowheader', { name }).getBoundingClientRect();

        await step(
            'A row shows its number, and its handle and checkbox show in the same cell once a person works in the row',
            async () => {
                const handle = canvas.getByRole('button', {
                    name: 'Move Glass Harbour',
                });
                const checkbox = canvas.getByRole('checkbox', {
                    name: 'Select Glass Harbour',
                });
                const cell = handle.closest('td');
                await expect(cell).not.toBeNull();
                await expect(checkbox.closest('td')).toBe(cell);
                const number = within(cell!).getByText('1');
                await expect(number).toBeVisible();
                await expect(handle).not.toBeVisible();
                await userEvent.click(checkbox);
                await waitFor(() => expect(handle).toBeVisible());
                await expect(checkbox).toBeVisible();
                await waitFor(() => expect(number).not.toBeVisible());
                // The cell is one square as tall as the row, and the handle is a thin rail on its start edge.
                const box = cell!.getBoundingClientRect();
                const rail = handle.getBoundingClientRect();
                await expect(
                    Math.abs(box.width - box.height)
                ).toBeLessThanOrEqual(1);
                await expect(
                    Math.abs(rail.left - box.left)
                ).toBeLessThanOrEqual(1);
                await expect(rail.right).toBeLessThanOrEqual(
                    checkbox.getBoundingClientRect().left
                );
                const all = canvas
                    .getByRole('checkbox', { name: 'Select all rows' })
                    .getBoundingClientRect();
                await expect(
                    Math.abs(all.left - checkbox.getBoundingClientRect().left)
                ).toBeLessThanOrEqual(1);
                await userEvent.click(checkbox);
                await expect(checkbox).not.toBeChecked();
            }
        );

        await step(
            'A drag moves a row, and the rows between slide up',
            async () => {
                // dnd-kit captures the pointer on the body, which Firefox refuses for a pointer that userEvent makes.
                document.body.setPointerCapture = () => {};
                const handle = canvas.getByRole('button', {
                    name: 'Move Glass Harbour',
                });
                const first = boxOf('Glass Harbour');
                const second = boxOf('Paper Satellites');
                const third = boxOf('Northern Static');
                const start = handle.getBoundingClientRect();
                const x = start.left + start.width / 2;
                const y = third.top + third.height / 2 + 5;
                await userEvent.pointer({
                    keys: '[MouseLeft>]',
                    target: handle,
                    coords: {
                        clientX: x,
                        clientY: start.top + start.height / 2,
                    },
                });
                // A press on a handle starts the drag at once, and the dragged row then takes no pointer.
                await userEvent.pointer({
                    target: canvas.getByRole('rowheader', {
                        name: 'Paper Satellites',
                    }),
                    coords: { clientX: x, clientY: start.top + 20 },
                });
                await userEvent.pointer({
                    target: canvas.getByRole('rowheader', {
                        name: 'Northern Static',
                    }),
                    coords: { clientX: x, clientY: y },
                });
                await waitFor(() =>
                    expect(
                        Math.abs(
                            boxOf('Paper Satellites').top -
                                (second.top - first.height)
                        )
                    ).toBeLessThanOrEqual(1)
                );
                // The lifted row leaves the scroll area, so a clip must still hide the columns that the area hides.
                const lifted = canvas
                    .getByRole('rowheader', { name: 'Glass Harbour' })
                    .closest('tr')!;
                const viewport = findScroller(
                    canvas.getByRole('rowheader', { name: 'Paper Satellites' })
                ).getBoundingClientRect();
                const clip = /inset\(\S+ ([\d.]+)px/.exec(
                    getComputedStyle(lifted).clipPath
                );
                const shown =
                    lifted.getBoundingClientRect().right -
                    Number(clip?.[1] ?? 0);
                await expect(shown).toBeLessThanOrEqual(viewport.right + 1);
                await userEvent.pointer({
                    keys: '[/MouseLeft]',
                    coords: { clientX: x, clientY: y },
                });
                await waitFor(() =>
                    expect(args.onReorder).toHaveBeenCalledWith(0, 2)
                );
                await waitFor(() =>
                    expect(readTitles(canvasElement).slice(0, 3)).toEqual([
                        'Paper Satellites',
                        'Northern Static',
                        'Glass Harbour',
                    ])
                );
            }
        );

        await step('The keys move a row', async () => {
            const handle = canvas.getByRole('button', {
                name: 'Move Paper Satellites',
            });
            handle.focus();
            await userEvent.keyboard(' ');
            await userEvent.keyboard('{ArrowDown}');
            await userEvent.keyboard(' ');
            await waitFor(() =>
                expect(args.onReorder).toHaveBeenLastCalledWith(0, 1)
            );
            await waitFor(() =>
                expect(
                    canvas.getByRole('button', {
                        name: 'Move Paper Satellites',
                    })
                ).toHaveFocus()
            );
        });

        await step("Rows can't move while a column sorts them", async () => {
            await userEvent.click(
                canvas.getByRole('button', { name: 'Title' })
            );
            const handles = canvas.getAllByRole('button', { name: /^Move / });
            for (const handle of handles) {
                await expect(handle).toHaveAttribute('aria-disabled', 'true');
            }
            await userEvent.hover(handles[0]!);
            // The tooltip only shows, so a person finds it by its text.
            await waitFor(() =>
                expect(
                    page.getByText('Clear the sort to move rows')
                ).toBeVisible()
            );
        });
    },
});
