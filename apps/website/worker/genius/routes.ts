/** A Genius call that the Worker allows: a search, or one song, artist or album by its ID. */
export type GeniusRoute =
    | { kind: 'search'; query: string }
    | { kind: 'song' | 'artist' | 'album'; id: string };

/** The longest search the Worker passes on. A song title and an artist fit with room to spare. */
const MAX_QUERY_LENGTH = 200;

/** How long Cloudflare keeps each kind of answer, in seconds. A search changes more often than a song page. */
export const CACHE_SECONDS: Record<GeniusRoute['kind'], number> = {
    search: 86_400,
    song: 604_800,
    artist: 604_800,
    album: 604_800,
};

const GENIUS_API = 'https://api.genius.com';

// Only these paths reach Genius, so the Worker can't be used as a proxy for the rest of its API.
const ID_ROUTE = /^\/api\/genius\/(songs|artists|albums)\/(\d+)$/;
const KINDS = new Map<string, Exclude<GeniusRoute['kind'], 'search'>>([
    ['songs', 'song'],
    ['artists', 'artist'],
    ['albums', 'album'],
]);

/** The Genius call for a request to the Worker, or null for anything it doesn't allow. */
export function matchRoute(url: URL): GeniusRoute | null {
    if (url.pathname === '/api/genius/search') {
        const query = url.searchParams.get('q') ?? '';
        if (query === '' || query.length > MAX_QUERY_LENGTH) return null;
        return { kind: 'search', query };
    }

    const match = ID_ROUTE.exec(url.pathname);
    const kind = KINDS.get(match?.[1] ?? '');
    const id = match?.[2];
    if (kind === undefined || id === undefined) return null;
    return { kind, id };
}

/** The Genius API URL for a route. Song, artist and album pages ask for plain text, so no HTML reaches the extension. */
export function toGeniusUrl(route: GeniusRoute): string {
    if (route.kind === 'search') {
        return `${GENIUS_API}/search?${new URLSearchParams({ q: route.query })}`;
    }
    return `${GENIUS_API}/${route.kind}s/${route.id}?text_format=plain`;
}
