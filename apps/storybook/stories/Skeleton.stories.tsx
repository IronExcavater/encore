import { expect } from 'storybook/test';

import { Disc3, Ellipsis } from '@encore/icons';
import Button from '@encore/ui/Button';
import Card from '@encore/ui/Card';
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
                <div className="grid size-10 shrink-0 place-items-center rounded-small bg-overlay">
                    <Disc3 aria-hidden className="size-5 text-subdued" />
                </div>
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
                    <Text
                        render={<p />}
                        className="text-small text-subdued"
                        maxLines={1}
                    >
                        {track?.artist}
                    </Text>
                </Skeleton>
            </div>
            <Skeleton loading={loading}>
                <Button
                    variant="tertiary"
                    icon={<Ellipsis />}
                    aria-label={`More options for ${track?.title ?? 'track'}`}
                />
            </Skeleton>
        </li>
    );
}

type AlbumCardProps = {
    loading: boolean;
};

/** An album in a shelf, before its name, year and cover arrive. */
function AlbumCard({ loading }: AlbumCardProps) {
    return (
        <Card className="w-36">
            <Skeleton loading={loading}>
                <div
                    className="mb-3 grid aspect-square place-items-center rounded-small bg-overlay"
                    data-testid="cover"
                >
                    <Disc3 aria-hidden className="size-10 text-subdued" />
                </div>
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
        children: <Text render={<p />} className="w-72 font-bold" />,
    },
    argTypes: {
        children: { control: false },
    },
});

/**
 * A track list loads its next page. The loaded rows show as they are, and each row that loads has a placeholder in
 * the shape of each part: the cover, a line for each text with a width of its own, and the round button.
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
        const placeholders = titles.slice(TRACKS.length);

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
            'A line with no text yet is one line tall, with a width of its own',
            async () => {
                const lineHeight = loadedTitle.getBoundingClientRect().height;
                const widths = new Set<number>();
                for (const title of placeholders) {
                    const box = title.getBoundingClientRect();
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
                const delays = placeholders.map(
                    (title) => getComputedStyle(title, '::after').animationDelay
                );
                await expect(new Set(delays).size).toBeGreaterThan(1);
            }
        );

        await step(
            'Assistive technology and the keyboard reach only the loaded rows',
            async () => {
                const buttons = canvas.getAllByRole('button', {
                    name: /More options/,
                });
                await expect(buttons).toHaveLength(TRACKS.length);
                for (const button of buttons) {
                    await userEvent.tab();
                    await expect(button).toHaveFocus();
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

/** A shelf of new releases on its first load. Each cover placeholder keeps the square of the cover. */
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
