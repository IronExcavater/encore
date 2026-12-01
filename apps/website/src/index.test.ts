import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import worker from './index';

const BASE = 'https://encore.example.workers.dev';
const SONG = { response: { song: { id: 10364442, title: 'Espresso' } } };

// Node's Request, the env and the context are stand-ins for Cloudflare's, so the test calls the handler with loose types.
const handle = worker.fetch as unknown as (
    request: Request,
    env: unknown,
    context: unknown
) => Promise<Response>;

// Stand-ins for Cloudflare's bindings, which Node doesn't have.
function createEnv(allowed = true) {
    const limit = vi.fn(async (_options: { key: string }) => ({
        success: allowed,
    }));
    return {
        env: { GENIUS_ACCESS_TOKEN: 'token-123', GENIUS_LIMITER: { limit } },
        limit,
    };
}

function createContext() {
    const pending: Promise<unknown>[] = [];
    return {
        context: {
            waitUntil: (promise: Promise<unknown>) => pending.push(promise),
            passThroughOnException: () => undefined,
            props: {},
        },
        settle: () => Promise.all(pending),
    };
}

function createCache() {
    const stored = new Map<string, Response>();
    return {
        stored,
        cache: {
            match: vi.fn(async (key: string) => stored.get(key)?.clone()),
            put: vi.fn(async (key: string, response: Response) => {
                stored.set(key, response);
            }),
        },
    };
}

let geniusFetch = vi.fn<typeof fetch>();
let cache = createCache();

beforeEach(() => {
    geniusFetch = vi.fn<typeof fetch>(async () => Response.json(SONG));
    cache = createCache();
    vi.stubGlobal('fetch', geniusFetch);
    vi.stubGlobal('caches', { default: cache.cache });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

async function call(path: string, init: RequestInit = {}, allowed = true) {
    const { env } = createEnv(allowed);
    const { context, settle } = createContext();
    const response = await handle(
        new Request(`${BASE}${path}`, {
            headers: { 'CF-Connecting-IP': '203.0.113.7' },
            ...init,
        }),
        env,
        context
    );
    await settle();
    return response;
}

describe('the Genius proxy', () => {
    it('returns 404 for a path it does not allow, without a call to Genius', async () => {
        expect((await call('/api/genius/annotations/1')).status).toBe(404);
        expect(geniusFetch).not.toHaveBeenCalled();
    });

    it('returns 404 for a request that is not a GET', async () => {
        expect(
            (await call('/api/genius/songs/1', { method: 'POST' })).status
        ).toBe(404);
    });

    it('asks Genius with the token and returns its answer as it is', async () => {
        const response = await call('/api/genius/songs/10364442');
        expect(await response.json()).toEqual(SONG);
        const [url, init] = geniusFetch.mock.calls[0] ?? [];
        expect(url).toBe(
            'https://api.genius.com/songs/10364442?text_format=plain'
        );
        expect(new Headers(init?.headers).get('Authorization')).toBe(
            'Bearer token-123'
        );
    });

    it('sends no CORS header, so a web page can not read the proxy', async () => {
        const response = await call('/api/genius/songs/10364442');
        expect(response.headers.get('Access-Control-Allow-Origin')).toBeNull();
    });

    it("passes Genius's own error status on", async () => {
        geniusFetch.mockResolvedValue(
            Response.json({ meta: { status: 404 } }, { status: 404 })
        );
        expect((await call('/api/genius/songs/1')).status).toBe(404);
    });

    it('returns 429 with Retry-After when the client is over its limit', async () => {
        const response = await call('/api/genius/search?q=Espresso', {}, false);
        expect(response.status).toBe(429);
        expect(response.headers.get('Retry-After')).toBe('60');
        expect(geniusFetch).not.toHaveBeenCalled();
    });

    it('keeps a song for a week and answers the next request from the cache', async () => {
        await call('/api/genius/songs/10364442');
        const stored = cache.stored.get(
            'https://api.genius.com/songs/10364442?text_format=plain'
        );
        expect(stored?.headers.get('Cache-Control')).toBe('max-age=604800');
        await call('/api/genius/songs/10364442');
        expect(geniusFetch).toHaveBeenCalledTimes(1);
    });

    it('tells clients not to keep an error answer', async () => {
        geniusFetch.mockResolvedValue(new Response('', { status: 503 }));
        const response = await call('/api/genius/songs/1');
        expect(response.headers.get('Cache-Control')).toBe('no-store');
    });

    it('does not keep an error answer', async () => {
        geniusFetch.mockResolvedValue(new Response('', { status: 503 }));
        await call('/api/genius/songs/1');
        expect(cache.stored.size).toBe(0);
    });

    it('returns 502 when Genius can not be reached', async () => {
        geniusFetch.mockRejectedValue(new TypeError('fetch failed'));
        expect((await call('/api/genius/songs/1')).status).toBe(502);
    });

    it('returns 500 when the token secret is missing', async () => {
        const { context } = createContext();
        const response = await handle(
            new Request(`${BASE}/api/genius/songs/1`),
            { GENIUS_LIMITER: createEnv().env.GENIUS_LIMITER },
            context
        );
        expect(response.status).toBe(500);
        expect(geniusFetch).not.toHaveBeenCalled();
    });
});
