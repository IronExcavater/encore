import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createWorld } from '../testing';

const SONG = { response: { song: { id: 10257779, title: 'Espresso' } } };

let genius = vi.fn<typeof fetch>();

beforeEach(() => {
    genius = vi.fn<typeof fetch>(async () => Response.json(SONG));
    vi.stubGlobal('fetch', genius);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

async function errorCode(response: Response): Promise<unknown> {
    const body: unknown = await response.json();
    return typeof body === 'object' && body !== null && 'error' in body
        ? body.error
        : body;
}

describe('the Genius API', () => {
    it('asks Genius with the token and passes its answer on as it is', async () => {
        const response = await createWorld().call('/api/genius/songs/10257779');
        expect(await response.json()).toEqual(SONG);
        const [url, init] = genius.mock.calls[0] ?? [];
        expect(url).toBe(
            'https://api.genius.com/songs/10257779?text_format=plain'
        );
        expect(new Headers(init?.headers).get('Authorization')).toBe(
            'Bearer token-123'
        );
    });

    it('sends no CORS header, so a web page can not read it', async () => {
        const response = await createWorld().call('/api/genius/songs/10257779');
        expect(response.headers.get('Access-Control-Allow-Origin')).toBeNull();
    });

    it('answers a path it does not allow with a JSON 404, without a call to Genius', async () => {
        const response = await createWorld().call('/api/genius/annotations/1');
        expect(response.status).toBe(404);
        expect(await errorCode(response)).toMatchObject({ code: 'not_found' });
        expect(genius).not.toHaveBeenCalled();
    });

    it('answers a request that is not a GET with 405 and the allowed method', async () => {
        const response = await createWorld().call('/api/genius/songs/1', {
            method: 'POST',
        });
        expect(response.status).toBe(405);
        expect(response.headers.get('Allow')).toBe('GET');
    });

    it("passes Genius's own error status on, and tells clients not to keep it", async () => {
        genius.mockResolvedValue(new Response('', { status: 503 }));
        const response = await createWorld().call('/api/genius/songs/1');
        expect(response.status).toBe(503);
        expect(response.headers.get('Cache-Control')).toBe('no-store');
    });

    it('answers 429 with Retry-After when the client is over its limit', async () => {
        const response = await createWorld({ allowed: false }).call(
            '/api/genius/search?q=Espresso'
        );
        expect(response.status).toBe(429);
        expect(response.headers.get('Retry-After')).toBe('60');
        expect(await errorCode(response)).toMatchObject({
            code: 'rate_limited',
        });
        expect(genius).not.toHaveBeenCalled();
    });

    it('limits each client by its address', async () => {
        const world = createWorld();
        await world.call('/api/genius/songs/1');
        expect(world.limit).toHaveBeenCalledWith({ key: '203.0.113.7' });
    });

    it('keeps a song for a week and answers the next request from the cache', async () => {
        const world = createWorld();
        await world.call('/api/genius/songs/10257779');
        const stored = world.stored.get(
            'https://api.genius.com/songs/10257779?text_format=plain'
        );
        expect(stored?.headers.get('Cache-Control')).toBe('max-age=604800');
        await world.call('/api/genius/songs/10257779');
        expect(genius).toHaveBeenCalledTimes(1);
    });

    it('does not keep an error answer in the cache', async () => {
        genius.mockResolvedValue(new Response('', { status: 503 }));
        const world = createWorld();
        await world.call('/api/genius/songs/1');
        expect(world.stored.size).toBe(0);
    });

    it('answers 502 when Genius can not be reached', async () => {
        genius.mockRejectedValue(new TypeError('fetch failed'));
        const response = await createWorld().call('/api/genius/songs/1');
        expect(response.status).toBe(502);
        expect(await errorCode(response)).toMatchObject({
            code: 'upstream_unreachable',
        });
    });

    it('answers 500 when the token secret is missing', async () => {
        const response = await createWorld({ token: '' }).call(
            '/api/genius/songs/1'
        );
        expect(response.status).toBe(500);
        expect(await errorCode(response)).toMatchObject({
            code: 'not_configured',
        });
        expect(genius).not.toHaveBeenCalled();
    });
});
