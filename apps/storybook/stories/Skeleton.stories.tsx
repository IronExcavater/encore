import { expect, within } from 'storybook/test';

import { Ellipsis, Play, UserPlus } from '@encore/icons';
import Button from '@encore/ui/Button';
import Card from '@encore/ui/Card';
import Link from '@encore/ui/Link';
import Marquee from '@encore/ui/Marquee';
import Skeleton from '@encore/ui/Skeleton';
import Text from '@encore/ui/Text';

import preview from '../.storybook/preview';
import { TRACKS } from './shared';

type Track = (typeof TRACKS)[number];

type TrackRowProps = {
    track?: Track | undefined;
    loading?: boolean;
};

/** A row of a track list, with a placeholder in each part while its track loads. */
function TrackRow({ track, loading = false }: TrackRowProps) {
    return (
        <li className="flex items-center gap-3 py-2">
            <Skeleton loading={loading}>
                <img
                    src={track?.cover}
                    alt=""
                    className="size-10 shrink-0 rounded-small"
                />
            </Skeleton>
            <div className="min-w-0 flex-1">
                <Skeleton loading={loading}>
                    <Text
                        render={<p />}
                        className="font-bold"
                        maxLines={1}
                        data-testid="title"
                    >
                        {track?.title}
                    </Text>
                </Skeleton>
                <Skeleton loading={loading}>
                    <Link href="#artist" className="text-small text-subdued">
                        {track?.artist}
                    </Link>
                </Skeleton>
            </div>
            <Skeleton loading={loading}>
                <Button
                    variant="tertiary"
                    icon={<Ellipsis data-testid="more-icon" />}
                    aria-label={`More options for ${track?.title ?? 'track'}`}
                />
            </Skeleton>
        </li>
    );
}

type AlbumCardProps = {
    loading: boolean;
};

/** An album in a shelf, before its cover, name and year arrive. */
function AlbumCard({ loading }: AlbumCardProps) {
    return (
        <Card className="w-36">
            <Skeleton loading={loading}>
                <img
                    alt=""
                    className="mb-3 aspect-square w-full rounded-small"
                    data-testid="cover"
                />
            </Skeleton>
            <Skeleton loading={loading}>
                <Text render={<p />} className="font-bold" maxLines={1} />
            </Skeleton>
            <Skeleton loading={loading}>
                <Text render={<p />} className="text-small text-subdued" />
            </Skeleton>
        </Card>
    );
}

const meta = preview.meta({
    title: 'Skeleton',
    component: Skeleton,
    args: {
        loading: true,
        children: <Text render={<p />} className="font-bold" />,
    },
    argTypes: {
        children: { control: false },
    },
});

/**
 * A track list loads its next page. The loaded rows show as they are, and each row that loads has a placeholder in
 * the shape of each part: the cover image, a line for each text with a length of its own, and the round button.
 */
export const NextPage = meta.story({
    render: ({ loading }) => (
        <ul aria-label="Liked songs" aria-busy={loading} className="w-80">
            {TRACKS.map((track) => (
                <TrackRow key={track.title} track={track} />
            ))}
            {TRACKS.map(({ title }) => (
                <TrackRow key={title} loading={loading} />
            ))}
        </ul>
    ),
    play: async ({ canvas, userEvent, step }) => {
        const rows = canvas.getAllByRole('listitem');
        const titles = canvas.getAllByTestId('title');
        const loadedTitle = titles[0]!;
        const lines = titles
            .slice(TRACKS.length)
            .map((title) => title.firstElementChild!);

        await step(
            'A row that loads keeps the height of a row that has loaded',
            async () => {
                const height = rows[0]!.getBoundingClientRect().height;
                for (const row of rows.slice(TRACKS.length)) {
                    const gap = Math.abs(
                        row.getBoundingClientRect().height - height
                    );
                    await expect(gap).toBeLessThanOrEqual(1);
                }
            }
        );

        await step(
            'A title with no text yet is one line tall, with a length of its own',
            async () => {
                const lineHeight = loadedTitle.getBoundingClientRect().height;
                const widths = new Set<number>();
                for (const line of lines) {
                    const box = line.getBoundingClientRect();
                    await expect(
                        Math.abs(box.height - lineHeight)
                    ).toBeLessThanOrEqual(1);
                    widths.add(Math.round(box.width));
                }
                await expect(widths.size).toBeGreaterThan(1);
            }
        );

        await step(
            'The shimmers of neighbouring lines are out of step',
            async () => {
                const delays = lines.map(
                    (line) => getComputedStyle(line, '::after').animationDelay
                );
                await expect(new Set(delays).size).toBeGreaterThan(1);
            }
        );

        await step(
            'A ghost button shows its icon as the placeholder, with no box',
            async () => {
                const icons = canvas.getAllByTestId('more-icon');
                const loaded = icons[0]!;
                const icon = icons[TRACKS.length]!;
                const button = icon.closest('button')!;
                await expect(getComputedStyle(icon).visibility).toBe('visible');
                await expect(getComputedStyle(icon).color).not.toBe(
                    getComputedStyle(loaded).color
                );
                await expect(getComputedStyle(button, '::before').content).toBe(
                    'none'
                );
            }
        );

        await step(
            'The keyboard reaches only the rows that have loaded',
            async () => {
                for (const row of rows.slice(0, TRACKS.length)) {
                    await userEvent.tab();
                    await expect(within(row).getByRole('link')).toHaveFocus();
                    await userEvent.tab();
                    await expect(within(row).getByRole('button')).toHaveFocus();
                }
                await userEvent.tab();
                const list = canvas.getByRole('list');
                await expect(
                    list.contains(list.ownerDocument.activeElement)
                ).toBe(false);
            }
        );
    },
});

/** A shelf of new releases on its first load. Each cover image is square before it has a picture. */
export const AlbumShelf = meta.story({
    render: ({ loading }) => (
        <section
            aria-label="New releases"
            aria-busy={loading}
            className="flex gap-3"
        >
            <AlbumCard loading={loading} />
            <AlbumCard loading={loading} />
            <AlbumCard loading={loading} />
        </section>
    ),
    play: async ({ canvas }) => {
        for (const cover of canvas.getAllByTestId('cover')) {
            const box = cover.getBoundingClientRect();
            await expect(box.width).toBeGreaterThan(0);
            await expect(Math.abs(box.width - box.height)).toBeLessThanOrEqual(
                1
            );
        }
    },
});

/**
 * The bar of the track that plays. Its name and artist sit in a column that is only as wide as its content, and the
 * name is in a Marquee, so the placeholder lines give the column its width.
 */
export const NowPlaying = meta.story({
    render: ({ loading }) => {
        const track = loading ? undefined : TRACKS[0];
        return (
            <section
                aria-label="Now playing"
                aria-busy={loading}
                className="flex w-80 items-center gap-3 rounded-medium bg-raised p-2"
                data-testid="bar"
            >
                <Skeleton loading={loading}>
                    <img
                        src={track?.cover}
                        alt=""
                        className="size-12 shrink-0 rounded-small"
                        data-testid="cover"
                    />
                </Skeleton>
                <div className="min-w-0">
                    <Marquee className="font-bold">
                        <Skeleton loading={loading}>
                            <Text data-testid="title">{track?.title}</Text>
                        </Skeleton>
                    </Marquee>
                    <Skeleton loading={loading}>
                        <Link
                            href="#artist"
                            className="text-small text-subdued"
                            data-testid="artist"
                        >
                            {track?.artist}
                        </Link>
                    </Skeleton>
                </div>
                <Skeleton loading={loading}>
                    <Button
                        icon={<Play />}
                        aria-label="Play"
                        className="ml-auto shrink-0"
                    />
                </Skeleton>
            </section>
        );
    },
    play: async ({ canvas, step }) => {
        const bar = canvas.getByTestId('bar').getBoundingClientRect();

        await step(
            'Each line has a length in a column that fits its content',
            async () => {
                for (const id of ['title', 'artist']) {
                    const line = canvas.getByTestId(id).getBoundingClientRect();
                    await expect(line.width).toBeGreaterThan(0);
                    await expect(line.right).toBeLessThanOrEqual(bar.right);
                }
            }
        );

        await step('The cover keeps its size', async () => {
            const cover = canvas.getByTestId('cover').getBoundingClientRect();
            await expect(Math.abs(cover.width - 48)).toBeLessThanOrEqual(1);
            await expect(Math.abs(cover.height - 48)).toBeLessThanOrEqual(1);
        });
    },
});

/**
 * The header of an artist page, with centred text. The name line stays in the centre, the round picture stays round,
 * the number of listeners waits in the middle of its sentence, and the ghost Follow button shows its icon and a line.
 */
export const ArtistHeader = meta.story({
    render: ({ loading }) => {
        const artist = loading ? undefined : TRACKS[0]?.artist;
        return (
            <header
                aria-label="Artist"
                aria-busy={loading}
                className="flex w-80 flex-col items-center gap-2 text-center"
            >
                <Skeleton loading={loading}>
                    <img
                        src={loading ? undefined : TRACKS[0]?.cover}
                        alt=""
                        className="size-24 rounded-full"
                        data-testid="picture"
                    />
                </Skeleton>
                <Skeleton loading={loading}>
                    <Text
                        render={<h2 />}
                        className="self-stretch text-x-large font-bold"
                        data-testid="name"
                    >
                        {artist}
                    </Text>
                </Skeleton>
                <Text
                    render={<p />}
                    className="text-small text-subdued"
                    data-testid="listeners"
                >
                    <Skeleton
                        loading={loading}
                        style={{ '--skeleton-width': '9ch' }}
                    >
                        <Text>{loading ? undefined : '1,204,377'}</Text>
                    </Skeleton>{' '}
                    monthly listeners
                </Text>
                <Skeleton loading={loading}>
                    <Button
                        variant="tertiary"
                        icon={<UserPlus data-testid="follow-icon" />}
                    >
                        Follow
                    </Button>
                </Skeleton>
            </header>
        );
    },
    play: async ({ canvas, step }) => {
        await step('The name line stays in the centre', async () => {
            const name = canvas.getByTestId('name');
            const box = name.getBoundingClientRect();
            const line = name.firstElementChild!.getBoundingClientRect();
            const gap = line.left - box.left - (box.right - line.right);
            await expect(Math.abs(gap)).toBeLessThanOrEqual(1);
        });

        await step('The round picture stays round', async () => {
            const picture = canvas.getByTestId('picture');
            const box = picture.getBoundingClientRect();
            const radius = parseFloat(
                getComputedStyle(picture).borderTopLeftRadius
            );
            await expect(radius).toBeGreaterThanOrEqual(box.width / 2);
        });

        await step(
            'A ghost button with a label shows its icon and a line for its label, with no box',
            async () => {
                const icon = canvas.getByTestId('follow-icon');
                const button = icon.closest('button')!;
                const label = within(button).getByText('Follow');
                await expect(getComputedStyle(button, '::before').content).toBe(
                    'none'
                );
                await expect(getComputedStyle(icon).visibility).toBe('visible');
                const line = getComputedStyle(label, '::before');
                await expect(line.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
                await expect(
                    Math.abs(
                        parseFloat(line.width) -
                            label.getBoundingClientRect().width
                    )
                ).toBeLessThanOrEqual(1);
                await expect(getComputedStyle(label).color).toBe(
                    'rgba(0, 0, 0, 0)'
                );
            }
        );

        await step('The sentence stays on one line', async () => {
            const sentence = canvas.getByTestId('listeners');
            const lineHeight = parseFloat(
                getComputedStyle(sentence).lineHeight
            );
            const height = sentence.getBoundingClientRect().height;
            await expect(Math.abs(height - lineHeight)).toBeLessThanOrEqual(1);
        });
    },
});
