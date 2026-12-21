import { useState } from 'react';
import { expect, waitFor, within } from 'storybook/test';

import {
    ArrowRight,
    Disc3,
    Download,
    Ellipsis,
    EyeOff,
    Folder,
    Heart,
    HeartOff,
    ListEnd,
    ListPlus,
    MicVocal,
    Plus,
    Share2,
    SlidersHorizontal,
} from '@encore/icons';
import Button from '@encore/ui/Button';
import Menu, { type MenuProps } from '@encore/ui/Menu';
import MenuActions from '@encore/ui/MenuActions';
import MenuGroup from '@encore/ui/MenuGroup';
import MenuRow from '@encore/ui/MenuRow';
import Separator from '@encore/ui/Separator';
import Text from '@encore/ui/Text';
import TextProvider from '@encore/ui/TextProvider';
import Tooltip from '@encore/ui/Tooltip';

import preview from '../.storybook/preview';
import { TRACKS } from './shared';

function toHashHref(to: string) {
    return `#${to}`;
}

// A track with a More button, a status line that shows what the last row did, and the route that a link went to.
function TrackWithMenu(props: MenuProps) {
    const [status, setStatus] = useState('');
    const [route, setRoute] = useState('/home');
    const [isSaved, setSaved] = useState(false);
    const [playlists, setPlaylists] = useState<string[]>(['Chill']);
    const track = TRACKS[1] ?? { title: '', artist: '' };

    // Each playlist is one row that turns on and off, with a Go to action at its end.
    const playlist = (name: string) => (
        <MenuRow
            checked={playlists.includes(name)}
            onCheckedChange={(next) => {
                setPlaylists((current) =>
                    next
                        ? [...current, name]
                        : current.filter((other) => other !== name)
                );
                setStatus(next ? `Added to ${name}` : `Removed from ${name}`);
            }}
            actions={
                <Tooltip label={`Go to ${name}`}>
                    <MenuRow icon={<ArrowRight />} href={`/playlist/${name}`}>
                        {`Go to ${name}`}
                    </MenuRow>
                </Tooltip>
            }
        >
            {name}
        </MenuRow>
    );

    const rows = (
        <>
            <MenuActions aria-label="Quick actions">
                <Tooltip label="Add to queue">
                    <MenuRow
                        icon={<ListEnd />}
                        onClick={() => setStatus('Added to queue')}
                    >
                        Add to queue
                    </MenuRow>
                </Tooltip>
                <Tooltip
                    label={
                        isSaved
                            ? 'Remove from your library'
                            : 'Save to your library'
                    }
                >
                    <MenuRow
                        icon={<Heart />}
                        pressed={isSaved}
                        pressedLabel="Remove from your library"
                        pressedIcon={<HeartOff />}
                        onPressedChange={(next) => {
                            setSaved(next);
                            setStatus(
                                next
                                    ? 'Saved to your library'
                                    : 'Removed from your library'
                            );
                        }}
                    >
                        Save to your library
                    </MenuRow>
                </Tooltip>
                <Tooltip label="Share">
                    <MenuRow
                        icon={<Share2 />}
                        onClick={() => setStatus('Copied the link')}
                    >
                        Share
                    </MenuRow>
                </Tooltip>
            </MenuActions>
            <MenuRow icon={<Disc3 />} href="/album/paper-satellites">
                Go to album
            </MenuRow>
            <MenuRow icon={<MicVocal />} href="/artist/the-quiet-hours">
                Go to artist
            </MenuRow>
            <MenuRow href="https://open.spotify.com/track/paper-satellites">
                Open in Spotify
            </MenuRow>
            <MenuRow
                icon={<ListPlus />}
                content={
                    <>
                        <MenuRow
                            icon={<Plus />}
                            onClick={() => setStatus('Created a playlist')}
                        >
                            New playlist
                        </MenuRow>
                        <Separator />
                        {playlist('Chill')}
                        <MenuRow
                            icon={<Folder />}
                            content={
                                <>
                                    {playlist('Rainy day')}
                                    {playlist('Focus')}
                                    {playlist(
                                        'Songs for the long train home through the hills'
                                    )}
                                    <MenuRow
                                        icon={<Folder />}
                                        content={playlist('Old mixes')}
                                    >
                                        Archive
                                    </MenuRow>
                                </>
                            }
                        >
                            Moods
                        </MenuRow>
                    </>
                }
            >
                Playlists
            </MenuRow>
            <MenuRow
                icon={<Download />}
                disabled
                onClick={() => setStatus('Downloaded')}
            >
                Download
            </MenuRow>
            <Separator />
            <MenuRow
                icon={<EyeOff />}
                tone="negative"
                shortcut="mod+delete"
                onClick={() => setStatus('Hid Paper Satellites')}
            >
                Hide this song from every playlist and mix
            </MenuRow>
        </>
    );

    return (
        <TextProvider navigate={setRoute} resolveHref={toHashHref}>
            <div className="grid w-72 gap-2">
                <div className="flex items-center gap-3 rounded-medium bg-raised p-3">
                    <div className="min-w-0 flex-1">
                        <Text className="block font-bold">{track.title}</Text>
                        <Text className="block text-small text-subdued">
                            {track.artist}
                        </Text>
                    </div>
                    <Menu {...props}>{rows}</Menu>
                </div>
                <Text render={<p />} role="status" className="text-subdued">
                    {status}
                </Text>
                <Text render={<p />} className="text-subdued">
                    Route: {route}
                </Text>
            </div>
        </TextProvider>
    );
}

// A View button with on/off rows and a Sort by choice, and a status line that shows the sort.
function ViewMenu(props: MenuProps) {
    const [showLyrics, setShowLyrics] = useState(false);
    const [showArt, setShowArt] = useState(true);
    const [sort, setSort] = useState('title');

    const rows = (
        <>
            <MenuRow checked={showLyrics} onCheckedChange={setShowLyrics}>
                Show lyrics
            </MenuRow>
            <MenuRow checked={showArt} onCheckedChange={setShowArt}>
                Show album art
            </MenuRow>
            <Separator />
            <MenuGroup label="Sort by" value={sort} onValueChange={setSort}>
                <MenuRow value="title">Title</MenuRow>
                <MenuRow value="artist">Artist</MenuRow>
                <MenuRow value="date added">Date added</MenuRow>
            </MenuGroup>
        </>
    );

    return (
        <div className="grid gap-2">
            <Menu {...props}>{rows}</Menu>
            <Text render={<p />} role="status" className="text-subdued">
                Sorted by {sort}
            </Text>
        </div>
    );
}

type TrackListProps = Pick<
    MenuProps,
    'submenus' | 'size' | 'backLabel' | 'disabled'
>;

// Each track row has a context menu and a More button, which share one set of rows.
function TrackList(props: TrackListProps) {
    const [status, setStatus] = useState('');

    return (
        <div className="grid w-80 gap-1">
            {TRACKS.map((track, index) => {
                const rows = (
                    <>
                        <MenuRow
                            icon={<ListEnd />}
                            onClick={() => setStatus(`Queued ${track.title}`)}
                        >
                            Add to queue
                        </MenuRow>
                        <MenuRow
                            icon={<Heart />}
                            onClick={() => setStatus(`Saved ${track.title}`)}
                        >
                            Save to your library
                        </MenuRow>
                    </>
                );

                return (
                    <Menu
                        key={track.title}
                        {...props}
                        openOn="contextmenu"
                        trigger={
                            <div
                                data-testid={`track-${index}`}
                                className="flex items-center gap-3 rounded-medium p-2 hover:bg-raised"
                            >
                                <div className="min-w-0 flex-1">
                                    <Text className="block font-bold">
                                        {track.title}
                                    </Text>
                                    <Text className="block text-small text-subdued">
                                        {track.artist}
                                    </Text>
                                </div>
                                <Menu
                                    trigger={
                                        <Button
                                            variant="tertiary"
                                            icon={<Ellipsis />}
                                            aria-label={`More options for ${track.title}`}
                                        />
                                    }
                                >
                                    {rows}
                                </Menu>
                            </div>
                        }
                    >
                        {rows}
                    </Menu>
                );
            })}
            <Text render={<p />} role="status" className="text-subdued">
                {status}
            </Text>
        </div>
    );
}

const meta = preview.meta({
    title: 'Menu',
    component: Menu,
    args: {
        side: 'bottom',
        align: 'start',
        gap: 4,
        showArrow: false,
        submenus: 'beside',
        size: 'medium',
        backLabel: 'Back',
        // A Tooltip and the Menu share the button: the Tooltip is the Menu's trigger, and it wraps the button.
        trigger: (
            <Tooltip>
                <Button
                    variant="tertiary"
                    icon={<Ellipsis />}
                    aria-label="More options for Paper Satellites"
                />
            </Tooltip>
        ),
    },
    argTypes: {
        side: {
            control: 'select',
            options: ['top', 'right', 'bottom', 'left'],
        },
        align: { control: 'select', options: ['start', 'center', 'end'] },
        submenus: {
            control: 'select',
            options: ['auto', 'beside', 'drill-down'],
        },
        size: { control: 'select', options: ['small', 'medium', 'large'] },
        trigger: { control: false },
        children: { control: false },
    },
    render: (args) => <TrackWithMenu {...args} />,
});

/** The More button of a track opens its actions, and the keys move between them as the ARIA menu pattern says. */
export const TrackActions = meta.story({
    play: async ({ canvas, canvasElement, userEvent, step }) => {
        const page = within(canvasElement.ownerDocument.body);
        const trigger = canvas.getByRole('button', {
            name: 'More options for Paper Satellites',
        });
        const status = canvas.getByRole('status');
        const findRow = (name: string) =>
            within(page.getByRole('menu')).getByRole('menuitem', { name });

        await step('The tooltip names the More button', async () => {
            await userEvent.hover(trigger);
            await waitFor(() =>
                expect(
                    page.getByText('More options for Paper Satellites')
                ).toBeVisible()
            );
            await userEvent.unhover(trigger);
        });

        await step('Enter opens the menu at the first row', async () => {
            await userEvent.tab();
            await expect(trigger).toHaveFocus();
            await userEvent.keyboard('{Enter}');
            await page.findByRole('menu');
            await waitFor(() => expect(findRow('Add to queue')).toHaveFocus());
        });

        await step(
            'The arrows, Home, End and typeahead move between rows',
            async () => {
                // The quick actions sit side by side, so → moves along them and ↓ leaves them.
                await userEvent.keyboard('{ArrowRight}');
                await waitFor(() =>
                    expect(findRow('Save to your library')).toHaveFocus()
                );
                await userEvent.keyboard('{ArrowDown}');
                await waitFor(() =>
                    expect(findRow('Go to album')).toHaveFocus()
                );
                // ↑ goes back to the action nearest the middle of the row.
                await userEvent.keyboard('{ArrowUp}');
                await waitFor(() =>
                    expect(findRow('Save to your library')).toHaveFocus()
                );
                await userEvent.keyboard('{End}');
                await waitFor(() =>
                    expect(
                        findRow('Hide this song from every playlist and mix')
                    ).toHaveFocus()
                );
                await userEvent.keyboard('{Home}');
                await waitFor(() =>
                    expect(findRow('Add to queue')).toHaveFocus()
                );
                await userEvent.keyboard('s');
                await waitFor(() =>
                    expect(findRow('Save to your library')).toHaveFocus()
                );
            }
        );

        await step('A disabled row does nothing', async () => {
            await userEvent.keyboard('{End}{ArrowUp}');
            const download = findRow('Download');
            await waitFor(() => expect(download).toHaveFocus());
            await expect(download).toHaveAttribute('aria-disabled', 'true');
            await userEvent.keyboard('{Enter}');
            await expect(page.getByRole('menu')).toBeVisible();
            await expect(status).toHaveTextContent(/^$/);
            await userEvent.click(download);
            await expect(page.getByRole('menu')).toBeVisible();
            await expect(status).toHaveTextContent(/^$/);
        });

        await step(
            'A long label cuts off and its shortcut stays whole',
            async () => {
                const row = findRow(
                    'Hide this song from every playlist and mix'
                );
                const label = within(row).getByText(
                    'Hide this song from every playlist and mix'
                );
                const shortcut = within(row).getByText(/^(⌘⌦|Ctrl\+Delete)$/);
                await expect(label.scrollWidth).toBeGreaterThan(
                    label.clientWidth
                );
                await expect(shortcut.scrollWidth).toBeLessThanOrEqual(
                    shortcut.clientWidth + 1
                );
                await expect(
                    page.getByRole('menu').getBoundingClientRect().width
                ).toBeLessThanOrEqual(321);
            }
        );

        await step(
            'The shortcut shows in the notation of the system',
            async () => {
                await expect(
                    within(
                        findRow('Hide this song from every playlist and mix')
                    ).getByText(/^(⌘⌦|Ctrl\+Delete)$/)
                ).toBeVisible();
            }
        );

        await step('Escape closes the menu and focus goes back', async () => {
            await userEvent.keyboard('{Escape}');
            await waitFor(() =>
                expect(page.queryByRole('menu')).not.toBeInTheDocument()
            );
            await waitFor(() => expect(trigger).toHaveFocus());
        });

        await step('An action runs and closes the menu', async () => {
            await userEvent.click(trigger);
            await userEvent.click(
                await page.findByRole('menuitem', {
                    name: 'Save to your library',
                })
            );
            await expect(status).toHaveTextContent('Saved to your library');
            await waitFor(() =>
                expect(page.queryByRole('menu')).not.toBeInTheDocument()
            );
        });

        await step(
            'A row that turns a state on and off names what it does next',
            async () => {
                await userEvent.click(trigger);
                await userEvent.click(
                    await page.findByRole('menuitem', {
                        name: 'Remove from your library',
                    })
                );
                await expect(status).toHaveTextContent(
                    'Removed from your library'
                );
                await waitFor(() =>
                    expect(page.queryByRole('menu')).not.toBeInTheDocument()
                );
                await userEvent.click(trigger);
                const save = await page.findByRole('menuitem', {
                    name: 'Save to your library',
                });
                await waitFor(() => expect(save).toBeVisible());
                await userEvent.keyboard('{Escape}');
                await waitFor(() =>
                    expect(page.queryByRole('menu')).not.toBeInTheDocument()
                );
            }
        );

        await step(
            'An app route goes through the router and closes the menu',
            async () => {
                await userEvent.click(trigger);
                await userEvent.click(
                    await page.findByRole('menuitem', { name: 'Go to album' })
                );
                await expect(
                    canvas.getByText('Route: /album/paper-satellites')
                ).toBeVisible();
                await waitFor(() =>
                    expect(page.queryByRole('menu')).not.toBeInTheDocument()
                );
            }
        );

        await step('A web address opens in a new tab', async () => {
            await userEvent.click(trigger);
            const row = await page.findByRole('menuitem', {
                name: /^Open in Spotify.*opens in a new tab/,
            });
            // The test stops the browser after the row handles the click, so no tab opens.
            window.addEventListener(
                'click',
                (event) => event.preventDefault(),
                {
                    once: true,
                }
            );
            await userEvent.click(row);
            await waitFor(() =>
                expect(page.queryByRole('menu')).not.toBeInTheDocument()
            );
        });

        // The story ends here, so axe checks the colours of a highlighted negative row.
        await step('A highlighted negative row stays readable', async () => {
            await userEvent.click(trigger);
            const menu = await page.findByRole('menu');
            await waitFor(() =>
                expect(menu.contains(document.activeElement)).toBe(true)
            );
            await userEvent.keyboard('{End}');
            await waitFor(() =>
                expect(
                    findRow('Hide this song from every playlist and mix')
                ).toHaveFocus()
            );
        });
    },
});

/** Playlists opens levels beside their rows, three deep, and the keys move between them. */
export const AddToPlaylist = meta.story({
    play: async ({ canvas, canvasElement, userEvent, step }) => {
        const page = within(canvasElement.ownerDocument.body);
        const trigger = canvas.getByRole('button', {
            name: 'More options for Paper Satellites',
        });
        const status = canvas.getByRole('status');
        const findAnywhere = (name: string) =>
            page.getByRole('menuitem', { name });
        const countMenus = () => page.queryAllByRole('menu').length;
        // The keys go to the menu only after focus moves into it, so the steps wait for that.
        const openByClick = async () => {
            await userEvent.click(trigger);
            const menu = await page.findByRole('menu');
            await waitFor(() =>
                expect(menu.contains(document.activeElement)).toBe(true)
            );
        };

        await step('→ opens a level, and ← comes back to its row', async () => {
            await openByClick();
            await userEvent.keyboard('{End}{ArrowUp}{ArrowUp}');
            await waitFor(() =>
                expect(findAnywhere('Playlists')).toHaveFocus()
            );
            await userEvent.keyboard('{ArrowRight}');
            await waitFor(() => expect(countMenus()).toBe(2));
            await waitFor(() =>
                expect(findAnywhere('New playlist')).toHaveFocus()
            );
            await userEvent.keyboard('{ArrowLeft}');
            await waitFor(() => expect(countMenus()).toBe(1));
            await waitFor(() =>
                expect(findAnywhere('Playlists')).toHaveFocus()
            );
        });

        const menuOf = (name: string) =>
            page
                .getAllByRole('menu')
                .find((menu) => within(menu).queryByRole('menuitem', { name }));

        // Base UI moves a level to stay in the window, so each check needs room in the window.
        await step('Hover opens a level beside its row', async () => {
            const row = findAnywhere('Playlists');
            await userEvent.hover(row);
            await waitFor(() => expect(countMenus()).toBe(2));
            await waitFor(() => {
                const parent = menuOf('Playlists')?.getBoundingClientRect();
                const level = menuOf('New playlist')?.getBoundingClientRect();
                expect(parent && level).toBeDefined();
                if (!parent || !level) return;
                const { clientWidth, clientHeight } = document.documentElement;
                const rowTop = row.getBoundingClientRect().top;
                const roomBelow = clientHeight - rowTop - 8 >= level.height;
                const roomBeside =
                    Math.max(clientWidth - parent.right, parent.left) - 8 >=
                    level.width + 4;
                // The popup has 4 px of padding, so its first row lines up with the row that opened it.
                if (roomBelow && roomBeside) {
                    expect(
                        Math.abs(level.top + 4 - rowTop)
                    ).toBeLessThanOrEqual(1);
                }
                // A level beside its parent keeps the menu gap of 4 px.
                if (roomBeside) {
                    const gap = Math.max(
                        level.left - parent.right,
                        parent.left - level.right
                    );
                    expect(Math.abs(gap - 4)).toBeLessThanOrEqual(1);
                }
            });
            await userEvent.keyboard('{Escape}{Escape}');
            await waitFor(() => expect(countMenus()).toBe(0));
        });

        await step(
            'A click on a submenu row keeps its level open when the pointer leaves',
            async () => {
                await openByClick();
                await userEvent.click(findAnywhere('Add to playlist'));
                await waitFor(() => expect(countMenus()).toBe(2));
                await userEvent.hover(status);
                // A hover level shuts on the pointer move itself, so two frames are enough to see it shut.
                await new Promise(requestAnimationFrame);
                await new Promise(requestAnimationFrame);
                await expect(countMenus()).toBe(2);
                await userEvent.hover(findAnywhere('Go to album'));
                await waitFor(() => expect(countMenus()).toBe(1));
                await userEvent.keyboard('{Escape}');
                await waitFor(() => expect(countMenus()).toBe(0));
            }
        );

        await step(
            'A level goes the same way as its parent where it has room',
            async () => {
                await openByClick();
                await userEvent.keyboard('{End}{ArrowUp}{ArrowUp}{ArrowRight}');
                await waitFor(() =>
                    expect(findAnywhere('New playlist')).toHaveFocus()
                );
                await userEvent.keyboard('{End}{ArrowRight}');
                await waitFor(() =>
                    expect(
                        page.getByRole('menuitemcheckbox', {
                            name: 'Rainy day',
                        })
                    ).toHaveFocus()
                );
                await userEvent.keyboard('{End}{ArrowRight}');
                await waitFor(() =>
                    expect(
                        page.getByRole('menuitemcheckbox', {
                            name: 'Old mixes',
                        })
                    ).toHaveFocus()
                );
                await expect(countMenus()).toBe(4);
                await waitFor(() => {
                    const width = document.documentElement.clientWidth;
                    const levels = page
                        .getAllByRole('menu')
                        .map((menu) => menu.getBoundingClientRect());
                    const apart = (one: DOMRect, two: DOMRect) =>
                        one.right <= two.left + 1 || two.right <= one.left + 1;
                    for (const [index, level] of levels.entries()) {
                        const parent = levels[index - 1];
                        const grandparent = levels[index - 2];
                        if (!parent || !grandparent) continue;
                        const goesRight = parent.left >= grandparent.right - 1;
                        const room = goesRight
                            ? width - parent.right - 8
                            : parent.left - 8;
                        // Base UI moves a level that has no room on that side, so the check needs the room.
                        if (room < level.width + 4) continue;
                        expect(apart(level, parent)).toBe(true);
                        expect(apart(level, grandparent)).toBe(true);
                    }
                });
            }
        );

        await step('Escape closes one level at a time', async () => {
            await userEvent.keyboard('{Escape}');
            await waitFor(() => expect(countMenus()).toBe(3));
            await waitFor(() => expect(findAnywhere('Archive')).toHaveFocus());
            await userEvent.keyboard('{Escape}');
            await waitFor(() => expect(countMenus()).toBe(2));
            await waitFor(() => expect(findAnywhere('Moods')).toHaveFocus());
        });

        await step(
            'A playlist row turns on and keeps every level open',
            async () => {
                await userEvent.keyboard('{ArrowRight}');
                const rainy = page.getByRole('menuitemcheckbox', {
                    name: 'Rainy day',
                });
                await waitFor(() => expect(rainy).toHaveFocus());
                await userEvent.keyboard('{End}{ArrowRight}');
                const old = await page.findByRole('menuitemcheckbox', {
                    name: 'Old mixes',
                });
                await userEvent.click(old);
                await expect(status).toHaveTextContent('Added to Old mixes');
                await expect(old).toBeChecked();
                await expect(countMenus()).toBe(4);
            }
        );

        await step(
            'A row with an action at its end reaches it with →',
            async () => {
                await userEvent.keyboard('{ArrowRight}');
                await waitFor(() =>
                    expect(findAnywhere('Go to Old mixes')).toHaveFocus()
                );
                // Focus opens the action's tooltip, which has no role, so its text shows twice: in the row and in the tooltip.
                await waitFor(() =>
                    expect(page.getAllByText('Go to Old mixes')).toHaveLength(2)
                );
                // The first Escape hides only the tooltip, as WCAG asks of content on focus.
                await userEvent.keyboard('{Escape}');
                await waitFor(() =>
                    expect(page.getAllByText('Go to Old mixes')).toHaveLength(1)
                );
                await expect(countMenus()).toBe(4);
                // Escape closes one level at a time, after focus goes back to the level under it.
                for (const left of [3, 2, 1, 0]) {
                    await userEvent.keyboard('{Escape}');
                    await waitFor(() => expect(countMenus()).toBe(left));
                }
            }
        );
    },
});

/** On/off rows and a set of choices keep the menu open, so a person can change more than one. */
export const ViewOptions = meta.story({
    args: {
        trigger: <Button icon={<SlidersHorizontal />}>View</Button>,
    },
    render: (args) => <ViewMenu {...args} />,
    play: async ({ canvas, canvasElement, userEvent, step }) => {
        const page = within(canvasElement.ownerDocument.body);

        await step('A toggle keeps the menu open', async () => {
            await userEvent.click(canvas.getByRole('button', { name: 'View' }));
            // The menu fades in, so each check of its visibility waits for the fade.
            const row = await page.findByRole('menuitemcheckbox', {
                name: 'Show lyrics',
            });
            await userEvent.click(row);
            await expect(row).toHaveAttribute('aria-checked', 'true');
            await waitFor(() => expect(page.getByRole('menu')).toBeVisible());
        });

        await step('A new choice moves the check', async () => {
            const artist = page.getByRole('menuitemradio', { name: 'Artist' });
            await userEvent.click(artist);
            await expect(artist).toHaveAttribute('aria-checked', 'true');
            await expect(
                page.getByRole('menuitemradio', { name: 'Title' })
            ).toHaveAttribute('aria-checked', 'false');
            await expect(canvas.getByRole('status')).toHaveTextContent(
                'Sorted by artist'
            );
            await waitFor(() => expect(page.getByRole('menu')).toBeVisible());
        });

        await step('The group is named by its label', async () => {
            await expect(
                page.getByRole('group', { name: 'Sort by' })
            ).toBeVisible();
        });

        await step(
            'The label is shorter than a row, so it takes less room than a choice',
            async () => {
                const label = page.getByText('Sort by').parentElement;
                if (!label) throw new Error('The label is missing');
                const row = page.getByRole('menuitemradio', { name: 'Title' });
                await expect(label.getBoundingClientRect().height).toBeLessThan(
                    row.getBoundingClientRect().height
                );
            }
        );
    },
});

/** In a narrow surface, a submenu drills down over its parent level, and a Back row leads back to it. */
export const DrillDown = meta.story({
    args: { submenus: 'drill-down' },
    render: (args) => (
        <div className="w-[360px]">
            <TrackWithMenu {...args} />
        </div>
    ),
    play: async ({ canvas, canvasElement, userEvent, step }) => {
        const page = within(canvasElement.ownerDocument.body);
        const trigger = canvas.getByRole('button', {
            name: 'More options for Paper Satellites',
        });
        // A covered level is hidden, so these queries also find hidden menus.
        const findRow = (name: string) =>
            page.getByRole('menuitem', { name, hidden: true });
        const menuOf = (name: string) =>
            page
                .getAllByRole('menu', { hidden: true })
                .find((menu) =>
                    within(menu).queryByRole('menuitem', { name, hidden: true })
                );
        const expectFocus = (name: string) =>
            waitFor(() => expect(findRow(name)).toHaveFocus());

        // A hidden menu's rows have no name, so the steps keep the first menu from before it hides.
        let first: HTMLElement | undefined;

        await step('A click on a submenu row drills down', async () => {
            await userEvent.click(trigger);
            first = await page.findByRole('menu');
            const pressed = await page.findByRole('menuitem', {
                name: 'Playlists',
            });
            await userEvent.click(pressed);
            // A busy browser can focus the pressed row after the level opens, while its own level still fades.
            pressed.focus();
            await page.findByRole('menuitem', {
                name: 'Back, Playlists',
            });
            await waitFor(() => expect(first).not.toBeVisible());
            await waitFor(() => {
                const parent = first?.getBoundingClientRect();
                const level = menuOf('New playlist')?.getBoundingClientRect();
                expect(parent && level).toBeDefined();
                if (!parent || !level) return;
                expect(Math.abs(level.left - parent.left)).toBeLessThanOrEqual(
                    1
                );
                expect(Math.abs(level.top - parent.top)).toBeLessThanOrEqual(1);
            });
        });

        await step(
            'Escape, ← and Enter on the Back row each go back one level',
            async () => {
                await waitFor(() =>
                    expect(
                        menuOf('New playlist')?.contains(document.activeElement)
                    ).toBe(true)
                );
                await userEvent.keyboard('{End}{ArrowRight}');
                await expectFocus('Back, Moods');
                await userEvent.keyboard('{End}{ArrowRight}');
                await expectFocus('Back, Archive');
                await userEvent.keyboard('{Escape}');
                await expectFocus('Archive');
                await waitFor(() =>
                    expect(menuOf('Go to Rainy day')).toBeVisible()
                );
                await userEvent.keyboard('{ArrowLeft}');
                await expectFocus('Moods');
                // A key press on the Back row gives focus back to the row that opened the level.
                await userEvent.keyboard('{Home}');
                await expectFocus('Back, Playlists');
                await userEvent.keyboard('{Enter}');
                await waitFor(() => expect(first).toBeVisible());
                await expectFocus('Playlists');
            }
        );

        await step(
            'A level that slides in at the edge of the window adds no scroll bar',
            async () => {
                await userEvent.keyboard('{Escape}');
                await waitFor(() =>
                    expect(page.queryByRole('menu')).not.toBeInTheDocument()
                );
                // The story moves to the bottom right corner, where a level starts its slide past the edge.
                const root = canvasElement.ownerDocument.documentElement;
                const place = canvasElement.style.cssText;
                Object.assign(canvasElement.style, {
                    position: 'fixed',
                    insetInlineEnd: '0',
                    bottom: '0',
                    padding: '0',
                });
                // A fixed box adds no scroll area, so the trigger can touch the edge without a scroll bar.
                const gap =
                    root.clientWidth - trigger.getBoundingClientRect().right;
                canvasElement.style.insetInlineEnd = `${-gap}px`;
                const overflows: number[] = [];
                let sampling = true;
                const sample = () => {
                    if (!sampling) return;
                    overflows.push(
                        Math.max(
                            root.scrollWidth - root.clientWidth,
                            root.scrollHeight - root.clientHeight
                        )
                    );
                    requestAnimationFrame(sample);
                };
                requestAnimationFrame(sample);
                await userEvent.click(trigger);
                await userEvent.click(
                    await page.findByRole('menuitem', {
                        name: 'Playlists',
                    })
                );
                const level = await waitFor(() => {
                    const found = menuOf('New playlist');
                    expect(found).toBeVisible();
                    return found;
                });
                // The samples run until the level's slide ends.
                await Promise.all(
                    (level?.getAnimations() ?? []).map(
                        (animation) => animation.finished
                    )
                );
                sampling = false;
                canvasElement.style.cssText = place;
                await userEvent.keyboard('{Escape}{Escape}');
                await expect(
                    overflows.filter((overflow) => overflow > 0)
                ).toEqual([]);
            }
        );

        await step(
            'A click on the Back row highlights the row under the pointer',
            async () => {
                await waitFor(() =>
                    expect(page.queryByRole('menu')).not.toBeInTheDocument()
                );
                await userEvent.click(trigger);
                const parent = await page.findByRole('menu');
                await userEvent.click(
                    await page.findByRole('menuitem', {
                        name: 'Playlists',
                    })
                );
                const back = await page.findByRole('menuitem', {
                    name: 'Back, Playlists',
                });
                const { left, top, width, height } =
                    back.getBoundingClientRect();
                const point = {
                    clientX: left + width / 2,
                    clientY: top + height / 2,
                };
                // A user-event pointer has no place unless the step gives it one.
                await userEvent.pointer({
                    keys: '[MouseLeft]',
                    target: back,
                    coords: point,
                });
                await waitFor(() => expect(parent).toBeVisible());
                // With no row under the pointer, the level itself has focus and no row shows the highlight.
                const under = document
                    .elementFromPoint(point.clientX, point.clientY)
                    ?.closest<HTMLElement>('[role="menuitem"]');
                await waitFor(() =>
                    expect(document.activeElement).toBe(under ?? parent)
                );
                await expect(findRow('Playlists')).not.toHaveFocus();
                await userEvent.keyboard('{Escape}');
            }
        );
    },
});

/** With `submenus="auto"`, each level opens beside its row where there is room, and drills down where there isn't. */
export const FitsTheWindow = meta.story({
    args: { submenus: 'auto' },
    play: async ({ canvas, canvasElement, userEvent, step }) => {
        const page = within(canvasElement.ownerDocument.body);
        const trigger = canvas.getByRole('button', {
            name: 'More options for Paper Satellites',
        });
        const menuOf = (name: string) =>
            page
                .getAllByRole('menu', { hidden: true })
                .find((menu) =>
                    within(menu).queryByRole('menuitem', { name, hidden: true })
                );
        const expectFocusIn = (name: string) =>
            waitFor(() =>
                expect(menuOf(name)?.contains(document.activeElement)).toBe(
                    true
                )
            );

        await step(
            'A submenu never covers a menu that still shows',
            async () => {
                await userEvent.click(trigger);
                await expectFocusIn('Go to album');
                await userEvent.keyboard('{End}{ArrowUp}{ArrowUp}{ArrowRight}');
                await expectFocusIn('New playlist');
                await userEvent.keyboard('{End}{ArrowRight}');
                await expectFocusIn('Go to Rainy day');
                await userEvent.keyboard('{End}{ArrowRight}');
                await expectFocusIn('Go to Old mixes');
                // A covered level is hidden, so the query finds only the menus that still show.
                await waitFor(() => {
                    const shown = page
                        .getAllByRole('menu')
                        .map((menu) => menu.getBoundingClientRect());
                    for (const [index, one] of shown.entries()) {
                        for (const two of shown.slice(index + 1)) {
                            const apart =
                                one.right <= two.left + 1 ||
                                two.right <= one.left + 1 ||
                                one.bottom <= two.top + 1 ||
                                two.bottom <= one.top + 1;
                            expect(apart).toBe(true);
                        }
                    }
                });
            }
        );
    },
});

/** A long list of playlists scrolls inside the menu, with the same thin bar as the rest of the app. */
export const PlaylistPicker = meta.story({
    args: {
        trigger: <Button icon={<ListPlus />}>Add to playlist</Button>,
        children: (
            <>
                {Array.from({ length: 50 }, (_, index) => (
                    <MenuRow key={index}>Road trip {index + 1}</MenuRow>
                ))}
            </>
        ),
    },
    render: (args) => <Menu {...args} />,
    play: async ({ canvas, canvasElement, userEvent, step }) => {
        const page = within(canvasElement.ownerDocument.body);

        await step(
            'The last row scrolls into view in a scroll area',
            async () => {
                await userEvent.click(
                    canvas.getByRole('button', { name: 'Add to playlist' })
                );
                const menu = await page.findByRole('menu');
                await waitFor(() =>
                    expect(menu.contains(document.activeElement)).toBe(true)
                );
                await userEvent.keyboard('{End}');
                const last = page.getByRole('menuitem', {
                    name: 'Road trip 50',
                });
                await waitFor(() => expect(last).toHaveFocus());
                await waitFor(() =>
                    expect(
                        last.getBoundingClientRect().bottom
                    ).toBeLessThanOrEqual(
                        menu.getBoundingClientRect().bottom + 1
                    )
                );
                // The bar is hidden from assistive technology, so the step finds it by that.
                await expect(
                    menu.querySelector('[aria-hidden="true"]')
                ).toBeInstanceOf(HTMLElement);
            }
        );

        await step(
            'A press at the end of a row reaches the row, not the bar',
            async () => {
                const row = page.getByRole('menuitem', {
                    name: 'Road trip 50',
                });
                await userEvent.hover(row);
                // The bar shows and the row moves while the rows scroll, so each try measures the row again.
                await waitFor(() => {
                    const rect = row.getBoundingClientRect();
                    const target = document.elementFromPoint(
                        rect.right - 3,
                        rect.top + rect.height / 2
                    );
                    expect(row.contains(target)).toBe(true);
                });
            }
        );

        await step(
            'Tab leaves the menu, not into the scroll area',
            async () => {
                await userEvent.tab();
                await waitFor(() =>
                    expect(page.queryByRole('menu')).not.toBeInTheDocument()
                );
            }
        );
    },
});

/** A right click on a track opens its actions at the pointer, and the More button on each track opens the same rows. */
export const RightClick = meta.story({
    // The menus open at the pointer, so only the props that every menu shares reach them.
    parameters: {
        controls: { include: ['submenus', 'size', 'backLabel', 'disabled'] },
    },
    // A dense list of tracks takes small rows, so its menu fits the rows around it.
    args: { disabled: false, size: 'small' },
    render: ({ submenus, size, backLabel, disabled }) => (
        <TrackList
            submenus={submenus}
            size={size}
            backLabel={backLabel}
            disabled={disabled ?? false}
        />
    ),
    play: async ({ canvas, canvasElement, userEvent, step }) => {
        const page = within(canvasElement.ownerDocument.body);
        const rightClick = (index: number) =>
            userEvent.pointer({
                keys: '[MouseRight]',
                target: canvas.getByTestId(`track-${index}`),
            });
        const rowNames = () =>
            within(page.getByRole('menu'))
                .getAllByRole('menuitem')
                .map((row) => row.textContent);

        await step('A right click opens the menu on that row', async () => {
            await rightClick(0);
            const menu = await page.findByRole('menu');
            await expect(
                within(menu).getByRole('menuitem', { name: 'Add to queue' })
            ).toBeInTheDocument();
        });

        await step('Small rows are 24px tall', async () => {
            const row = within(page.getByRole('menu')).getByRole('menuitem', {
                name: 'Add to queue',
            });
            await expect(
                Math.abs(row.getBoundingClientRect().height - 24)
            ).toBeLessThanOrEqual(1);
            await userEvent.keyboard('{Escape}');
        });

        await step(
            'A right click on another row moves the menu there',
            async () => {
                await rightClick(1);
                await waitFor(() =>
                    expect(page.getAllByRole('menu')).toHaveLength(1)
                );
                await userEvent.click(
                    within(page.getByRole('menu')).getByRole('menuitem', {
                        name: 'Save to your library',
                    })
                );
                await expect(canvas.getByRole('status')).toHaveTextContent(
                    `Saved ${TRACKS[1]?.title}`
                );
            }
        );

        await step('Escape closes it', async () => {
            await rightClick(0);
            await page.findByRole('menu');
            await userEvent.keyboard('{Escape}');
            await waitFor(() =>
                expect(page.queryByRole('menu')).not.toBeInTheDocument()
            );
        });

        await step('The More button opens the same rows', async () => {
            await rightClick(0);
            await page.findByRole('menu');
            const fromRightClick = rowNames();
            await userEvent.keyboard('{Escape}');
            await waitFor(() =>
                expect(page.queryByRole('menu')).not.toBeInTheDocument()
            );
            await userEvent.click(
                canvas.getByRole('button', {
                    name: `More options for ${TRACKS[0]?.title}`,
                })
            );
            await page.findByRole('menu');
            await expect(rowNames()).toEqual(fromRightClick);
        });

        await step(
            'With a menu open, the page still takes the pointer',
            async () => {
                // A test click can pass a cover that a person's click hits, so the test reads what is under the pointer.
                const takesPointer = (title: HTMLElement) => {
                    const box = title.getBoundingClientRect();
                    const hit = document.elementFromPoint(
                        box.x + box.width / 2,
                        box.y + box.height / 2
                    );
                    return hit !== null && title.contains(hit);
                };
                await expect(
                    takesPointer(canvas.getByText(TRACKS[1]?.title ?? ''))
                ).toBe(true);
                await rightClick(1);
                await waitFor(() =>
                    expect(page.getAllByRole('menu')).toHaveLength(1)
                );
                // The page keeps its names under a right-click menu, so the role query still finds the button.
                await expect(
                    canvas.getByRole('button', {
                        name: `More options for ${TRACKS[0]?.title}`,
                    })
                ).toHaveAttribute('aria-expanded', 'false');
                await expect(
                    takesPointer(canvas.getByText(TRACKS[3]?.title ?? ''))
                ).toBe(true);
                await userEvent.keyboard('{Escape}');
                await waitFor(() =>
                    expect(page.queryByRole('menu')).not.toBeInTheDocument()
                );
            }
        );
    },
});
