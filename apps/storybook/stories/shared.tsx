import type { ReactNode } from 'react';

import { ListMusic, MapPin } from '@encore/icons';
import ScrollArea from '@encore/ui/ScrollArea';
import Text from '@encore/ui/Text';
import type { Noun } from '@encore/ui/TextProvider';

export const TRACKS = [
    {
        title: 'Glass Harbour',
        artist: 'Lumen Fields',
        cover: drawCover('#2e5e7e', '#8fd0c4'),
    },
    {
        title: 'Paper Satellites',
        artist: 'The Quiet Hours',
        cover: drawCover('#7a3b5e', '#f0a875'),
    },
    {
        title: 'Northern Static',
        artist: 'Ada Vale',
        cover: drawCover('#30365e', '#9b8fe0'),
    },
    {
        title: 'Slow Orbit',
        artist: 'Marlow Coast',
        cover: drawCover('#5e4a2e', '#e0d08f'),
    },
];

/** The names that Text decorates: each artist in a circle, each album in a square, a playlist and a place with icons. */
export const NOUNS: Noun[] = [
    ...TRACKS.map(({ artist, cover }) => ({
        match: artist,
        href: `/artist/${toSlug(artist)}`,
        image: { src: cover, shape: 'circle' as const },
    })),
    ...TRACKS.map(({ title, cover }) => ({
        match: title,
        href: `/album/${toSlug(title)}`,
        image: { src: cover, shape: 'square' as const },
    })),
    {
        match: 'Night Drive',
        href: '/playlist/night-drive',
        icon: <ListMusic />,
    },
    // A place has no page in the app, so it shows only its icon.
    { match: 'Harbour Town', icon: <MapPin /> },
];

function toSlug(name: string) {
    return name.toLowerCase().replaceAll(' ', '-');
}

// A cover in two colours, as a data URL, so a story shows a picture without the network.
function drawCover(from: string, to: string) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><linearGradient id="g" x2="1" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient><rect width="1" height="1" fill="url(#g)"/></svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

type PlaceholderProps = {
    children: ReactNode;
};

/** A panel that stands in for real content inside a layout component. */
export function Placeholder({ children }: PlaceholderProps) {
    return (
        <div className="grid size-full place-items-center bg-raised p-4">
            <Text className="text-center">{children}</Text>
        </div>
    );
}

type SurfaceProps = {
    bar: ReactNode;
    children: ReactNode;
};

/** A popup-sized frame with an app bar, for stories that need the app around a component. */
export function Surface({ bar, children }: SurfaceProps) {
    return (
        <div className="flex h-80 w-80 flex-col overflow-hidden rounded-medium border bg-default text-medium">
            <header className="flex h-14 shrink-0 items-center gap-1 border-b border-faint px-3">
                {bar}
            </header>
            <main className="flex min-h-0 flex-1 flex-col">
                <ScrollArea className="min-h-0 flex-1" aria-label="Content">
                    <div className="p-3">{children}</div>
                </ScrollArea>
            </main>
        </div>
    );
}
