import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';

import {
    Disc3,
    Download,
    Ellipsis,
    Heart,
    ListEnd,
    MicVocal,
    SlidersHorizontal,
    Trash2,
} from '@return-spotify-lyrics/icons';
import Button from '@return-spotify-lyrics/ui/Button';
import Menu, { type MenuProps } from '@return-spotify-lyrics/ui/Menu';
import MenuGroup from '@return-spotify-lyrics/ui/MenuGroup';
import MenuRow from '@return-spotify-lyrics/ui/MenuRow';
import Separator from '@return-spotify-lyrics/ui/Separator';
import Text from '@return-spotify-lyrics/ui/Text';
import TextProvider from '@return-spotify-lyrics/ui/TextProvider';
import Tooltip from '@return-spotify-lyrics/ui/Tooltip';

import { TRACKS } from './shared';

function toHashHref(to: string) {
    return `#${to}`;
}

// A track with a More button, a status line that shows what the last row did, and the route that a link went to.
function TrackWithMenu(props: MenuProps) {
    const [status, setStatus] = useState('');
    const [route, setRoute] = useState('/home');
    const track = TRACKS[1] ?? { title: '', artist: '' };

    const rows = (
        <>
            <MenuRow
                icon={<ListEnd />}
                shortcut="mod+shift+q"
                onClick={() => setStatus('Added to queue')}
            >
                Add to queue
            </MenuRow>
            <MenuRow
                icon={<Heart />}
                shortcut="mod+s"
                onClick={() => setStatus('Saved to your library')}
            >
                Save to your library
            </MenuRow>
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
                icon={<Download />}
                disabled
                onClick={() => setStatus('Downloaded')}
            >
                Download
            </MenuRow>
            <Separator />
            <MenuRow
                icon={<Trash2 />}
                tone="negative"
                shortcut="delete"
                onClick={() =>
                    setStatus('Removed from Songs for the long train home')
                }
            >
                Remove from Songs for the long train home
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
                    <Menu {...props} content={rows} />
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
            <Menu {...props} content={rows} />
            <Text render={<p />} role="status" className="text-subdued">
                Sorted by {sort}
            </Text>
        </div>
    );
}

const meta = {
    title: 'Menu',
    component: Menu,
    args: {
        side: 'bottom',
        align: 'start',
        gap: 4,
        showArrow: false,
        submenus: 'beside',
        backLabel: 'Back',
        // A Tooltip and the Menu share the button: the Menu wraps the Tooltip, and the Tooltip wraps the button.
        children: (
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
        children: { control: false },
        content: { control: false },
    },
    render: (args) => <TrackWithMenu {...args} />,
} satisfies Meta<typeof Menu>;

export default meta;

type Story = StoryObj<typeof meta>;

/** The More button of a track opens its actions, and the keys move between them as the ARIA menu pattern says. */
export const TrackActions: Story = {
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
            await waitFor(
                () =>
                    expect(
                        page.getByText('More options for Paper Satellites')
                    ).toBeVisible(),
                { timeout: 3000 }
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
                await userEvent.keyboard('{ArrowDown}');
                await waitFor(() =>
                    expect(findRow('Save to your library')).toHaveFocus()
                );
                await userEvent.keyboard('{End}');
                await waitFor(() =>
                    expect(
                        findRow('Remove from Songs for the long train home')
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
        });

        await step(
            'A long label cuts off and its shortcut stays whole',
            async () => {
                const row = findRow(
                    'Remove from Songs for the long train home'
                );
                const label = within(row).getByText(
                    'Remove from Songs for the long train home'
                );
                const shortcut = within(row).getByText(/^(⌦|Delete)$/);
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
                    within(findRow('Save to your library')).getByText(
                        /^(⌘S|Ctrl\+S)$/
                    )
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
    },
};

/** On/off rows and a set of choices keep the menu open, so a person can change more than one. */
export const ViewOptions: Story = {
    args: {
        children: <Button icon={<SlidersHorizontal />}>View</Button>,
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
    },
};
