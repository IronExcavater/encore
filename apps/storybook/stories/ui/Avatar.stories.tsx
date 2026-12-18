import { useState } from 'react';
import { expect, waitFor, within } from 'storybook/test';

import { LogOut, Music, Settings, User } from '@encore/icons';
import Avatar, { type AvatarProps } from '@encore/ui/Avatar';
import Badge from '@encore/ui/Badge';
import Card from '@encore/ui/Card';
import Menu from '@encore/ui/Menu';
import MenuRow from '@encore/ui/MenuRow';
import Skeleton from '@encore/ui/Skeleton';
import Text from '@encore/ui/Text';
import Tooltip from '@encore/ui/Tooltip';

import preview from '../../.storybook/preview';
import { TRACKS } from './shared';

/** A list of liked songs where a person chooses tracks by their covers. */
function ChooseTracks(args: AvatarProps) {
    const [chosen, setChosen] = useState<string[]>([]);
    const toggle = (title: string) =>
        setChosen((titles) =>
            titles.includes(title)
                ? titles.filter((other) => other !== title)
                : [...titles, title]
        );
    return (
        <section aria-label="Liked songs" className="w-80">
            <Text render={<p />} role="status" className="text-subdued">
                {`${chosen.length} chosen`}
            </Text>
            <ul>
                {TRACKS.map(({ title, artist, cover }) => (
                    <li key={title} className="flex items-center gap-3 py-2">
                        <Avatar
                            {...args}
                            src={cover}
                            aria-label={`Choose ${title}`}
                            checked={chosen.includes(title)}
                            onClick={() => toggle(title)}
                        />
                        <div className="min-w-0">
                            <Text render={<p />} className="font-bold">
                                {title}
                            </Text>
                            <Text
                                render={<p />}
                                className="text-small text-subdued"
                            >
                                {artist}
                            </Text>
                        </div>
                    </li>
                ))}
            </ul>
        </section>
    );
}

const meta = preview.meta({
    component: Avatar,
    args: {
        shape: 'circle',
        size: 40,
    },
    argTypes: {
        size: { control: 'text' },
        children: { control: false },
        badge: { control: false },
        render: { control: false },
    },
});

/**
 * The profile button in the app bar opens the account menu. The person has no picture, so the person icon shows, and
 * a dot on the edge of the circle tells them about a new release.
 */
export const ProfileMenu = meta.story({
    args: {
        size: 32,
        children: <User />,
        render: <button type="button" />,
        'aria-label': 'Your profile, new release',
        badge: <Badge dot aria-label="New release" />,
    },
    render: (args) => (
        <header className="flex w-80 items-center justify-between rounded-medium bg-raised p-3">
            <Text className="text-large font-bold">Home</Text>
            <Menu trigger={<Avatar {...args} />} align="end">
                <MenuRow icon={<User />}>Profile</MenuRow>
                <MenuRow icon={<Settings />}>Settings</MenuRow>
                <MenuRow icon={<LogOut />}>Log out</MenuRow>
            </Menu>
        </header>
    ),
    play: async ({ args, canvas, canvasElement, userEvent, step }) => {
        const page = within(canvasElement.ownerDocument.body);
        const avatar = canvas.getByRole('button', {
            name: args['aria-label'] ?? '',
        });

        await step('With no picture, the person icon shows', async () => {
            await expect(avatar.querySelector('svg')).toBeVisible();
        });

        await step('The dot sits on the edge of the circle', async () => {
            const box = avatar.getBoundingClientRect();
            const dot = canvas
                .getByRole('img', { name: 'New release' })
                .getBoundingClientRect();
            const radius = box.width / 2;
            const distance = Math.hypot(
                dot.left + dot.width / 2 - (box.left + radius),
                dot.top + dot.height / 2 - (box.top + radius)
            );
            await expect(Math.abs(distance - radius)).toBeLessThanOrEqual(1);
        });

        await step('Enter on the avatar opens the menu', async () => {
            await userEvent.tab();
            await expect(avatar).toHaveFocus();
            await userEvent.keyboard('{Enter}');
            const menu = await page.findByRole('menu');
            await waitFor(() =>
                expect(
                    within(menu).getByRole('menuitem', { name: 'Profile' })
                ).toHaveFocus()
            );
        });

        await step('Escape closes the menu and focus goes back', async () => {
            await userEvent.keyboard('{Escape}');
            await waitFor(() =>
                expect(page.queryByRole('menu')).not.toBeInTheDocument()
            );
            await expect(avatar).toHaveFocus();
        });
    },
});

/**
 * A list of what played last, where one cover loads, one is missing and one fails. The last two show the music icon.
 * A friend's profile with no picture shows their initials in a circle, and the next profile still loads.
 */
export const Covers = meta.story({
    args: {
        shape: 'square',
        children: <Music />,
    },
    render: (args) => (
        <ul aria-label="Recently played" className="w-80">
            {[
                ...TRACKS.slice(0, 1),
                {
                    title: 'Untitled demo',
                    artist: 'Ada Vale',
                    cover: undefined,
                },
                {
                    title: 'Lost Signal',
                    artist: 'Marlow Coast',
                    cover: 'data:image/png;base64,AAAA',
                },
            ].map(({ title, artist, cover }) => (
                <li key={title} className="flex items-center gap-3 py-2">
                    <Avatar {...args} src={cover} data-testid="cover" />
                    <div className="min-w-0">
                        <Text render={<p />} className="font-bold">
                            {title}
                        </Text>
                        <Text
                            render={<p />}
                            className="text-small text-subdued"
                        >
                            {artist}
                        </Text>
                    </div>
                </li>
            ))}
            <li className="flex items-center gap-3 py-2">
                <Avatar>AV</Avatar>
                <div className="min-w-0">
                    <Text render={<p />} className="font-bold">
                        Ada Vale
                    </Text>
                    <Text render={<p />} className="text-small text-subdued">
                        Profile
                    </Text>
                </div>
            </li>
            <li aria-busy className="flex items-center gap-3 py-2">
                <Skeleton>
                    <Avatar data-testid="loading" />
                </Skeleton>
                <div className="min-w-0">
                    <Skeleton>
                        <Text render={<p />} className="font-bold" />
                    </Skeleton>
                    <Skeleton>
                        <Text render={<p />} className="text-small" />
                    </Skeleton>
                </div>
            </li>
        </ul>
    ),
    play: async ({ canvas, step }) => {
        const [loaded, missing, broken] = canvas.getAllByTestId('cover');

        await step('A cover that loads shows its picture', async () => {
            const picture = loaded!.querySelector('img')!;
            await waitFor(() =>
                expect(picture.naturalWidth).toBeGreaterThan(0)
            );
            await expect(picture).toBeVisible();
            await waitFor(() =>
                expect(loaded!.querySelector('svg')).toBeNull()
            );
        });

        await step("A cover can't be dragged out of the page", async () => {
            await expect(loaded!.querySelector('img')).toHaveAttribute(
                'draggable',
                'false'
            );
        });

        await step('A missing cover shows the icon', async () => {
            await expect(missing!.querySelector('svg')).toBeVisible();
        });

        await step(
            'A cover that fails shows the icon, not a broken image',
            async () => {
                const picture = broken!.querySelector('img')!;
                await waitFor(() => expect(picture).not.toBeVisible());
                await expect(broken!.querySelector('svg')).toBeVisible();
            }
        );

        await step('A profile with no picture shows initials', async () => {
            await expect(canvas.getByText('AV')).toBeVisible();
        });

        await step(
            'A profile that loads shows a round placeholder',
            async () => {
                const placeholder = canvas.getByTestId('loading');
                const width = placeholder.getBoundingClientRect().width;
                const radius = parseFloat(
                    getComputedStyle(placeholder).borderTopLeftRadius
                );
                await expect(
                    getComputedStyle(placeholder, '::before').visibility
                ).toBe('visible');
                await expect(radius).toBeGreaterThanOrEqual(width / 2);
            }
        );
    },
});

/**
 * A person chooses tracks by their covers, as in a mail app. Each cover is a toggle button, and a check shows on the
 * covers that they chose.
 */
export const ChooseByCover = meta.story({
    args: {
        shape: 'square',
        render: <button type="button" />,
    },
    render: (args) => <ChooseTracks {...args} />,
    play: async ({ canvas, userEvent, step }) => {
        const [first, second] = TRACKS;
        const firstCover = canvas.getByRole('button', {
            name: `Choose ${first?.title}`,
        });
        const secondCover = canvas.getByRole('button', {
            name: `Choose ${second?.title}`,
        });
        const status = canvas.getByRole('status');

        await step('A click chooses a track and shows the check', async () => {
            await userEvent.click(firstCover);
            await expect(firstCover).toHaveAttribute('aria-pressed', 'true');
            await expect(status).toHaveTextContent('1 chosen');
            await waitFor(() =>
                expect(firstCover.querySelector('svg')).toBeVisible()
            );
        });

        await step('Space chooses the next track', async () => {
            await userEvent.tab();
            await expect(secondCover).toHaveFocus();
            await userEvent.keyboard(' ');
            await expect(secondCover).toHaveAttribute('aria-pressed', 'true');
            await expect(status).toHaveTextContent('2 chosen');
        });

        await step('A second click lets the track go', async () => {
            await userEvent.click(firstCover);
            await expect(firstCover).toHaveAttribute('aria-pressed', 'false');
            await expect(status).toHaveTextContent('1 chosen');
            await waitFor(() =>
                expect(firstCover.querySelector('svg')).not.toBeVisible()
            );
        });
    },
});

/**
 * A shelf of playlists in cards. Each cover fills the width of its card and stays square, and the icon of a playlist
 * with no cover grows with it.
 */
export const PlaylistShelf = meta.story({
    args: {
        shape: 'square',
        size: '100%',
        children: <Music />,
    },
    render: (args) => (
        <section
            aria-label="Your playlists"
            className="grid w-80 grid-cols-2 gap-3"
        >
            <Card render={<a href="#long-train-home" />}>
                <Avatar
                    {...args}
                    src={TRACKS[1]?.cover}
                    className="mb-3"
                    data-testid="cover"
                />
                <Text render={<p />} className="font-bold" maxLines={1}>
                    Songs for the long train home
                </Text>
            </Card>
            <Card render={<a href="#new-playlist" />}>
                <Avatar {...args} className="mb-3" data-testid="cover" />
                <Text render={<p />} className="font-bold" maxLines={1}>
                    New playlist
                </Text>
            </Card>
        </section>
    ),
    play: async ({ canvas, step }) => {
        const covers = canvas.getAllByTestId('cover');

        await step('Each cover fills its card and stays square', async () => {
            for (const cover of covers) {
                const box = cover.getBoundingClientRect();
                const card = cover.parentElement!.getBoundingClientRect();
                await expect(box.width).toBeGreaterThan(card.width / 2);
                await expect(
                    Math.abs(box.width - box.height)
                ).toBeLessThanOrEqual(1);
            }
        });

        await step('The icon grows with the cover', async () => {
            const cover = covers[1]!;
            const icon = cover.querySelector('svg')!.getBoundingClientRect();
            const expected = cover.getBoundingClientRect().width * 0.4;
            await expect(Math.abs(icon.width - expected)).toBeLessThanOrEqual(
                1
            );
        });
    },
});

/**
 * The artists of a track, each a round link to their page. A tooltip shows each name, and the name is the link's name
 * too.
 */
export const Credits = meta.story({
    args: {
        size: 32,
    },
    render: (args) => (
        <div role="group" aria-label="Artists" className="flex gap-2">
            {TRACKS.slice(0, 3).map(({ artist, cover }) => (
                <Tooltip key={artist}>
                    <Avatar
                        {...args}
                        src={cover}
                        aria-label={artist}
                        render={<a href={`#${artist}`} />}
                    />
                </Tooltip>
            ))}
        </div>
    ),
    play: async ({ canvas, canvasElement, userEvent }) => {
        const page = within(canvasElement.ownerDocument.body);
        const artist = TRACKS[0]!.artist;
        await userEvent.tab();
        await expect(canvas.getByRole('link', { name: artist })).toHaveFocus();
        await waitFor(() => expect(page.getByText(artist)).toBeVisible());
    },
});
