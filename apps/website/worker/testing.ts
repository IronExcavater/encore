import { vi } from 'vitest';

import worker from './index';

// The tests send requests to the live address, so a path in a test reads as it does in production.
const ORIGIN = 'https://encore.niclas-rogulski.workers.dev';

// Node's Request, the env and the context stand in for Cloudflare's, so the tests call the Worker with loose types.
const handle = worker.fetch as unknown as (
    request: Request,
    env: unknown,
    context: unknown
) => Promise<Response>;

/** Stand-ins for the Worker's bindings and Cloudflare's cache, which Node doesn't have. */
export function createWorld(
    options: { allowed?: boolean; token?: string } = {}
) {
    const { allowed = true, token = 'token-123' } = options;
    const assets = vi.fn(
        async (_request: Request) => new Response('<h1>Encore</h1>')
    );
    const limit = vi.fn(async (_options: { key: string }) => ({
        success: allowed,
    }));
    const stored = new Map<string, Response>();
    const cache = {
        match: vi.fn(async (key: string) => stored.get(key)?.clone()),
        put: vi.fn(async (key: string, response: Response) => {
            stored.set(key, response);
        }),
    };
    vi.stubGlobal('caches', { default: cache });

    const env = {
        ASSETS: { fetch: assets },
        GENIUS_LIMITER: { limit },
        ...(token === '' ? {} : { GENIUS_ACCESS_TOKEN: token }),
    };

    /** Sends a request through the Worker, and waits for the work it left for later, like a cache write. */
    async function call(
        path: string,
        init: RequestInit = {}
    ): Promise<Response> {
        const pending: Promise<unknown>[] = [];
        const context = {
            waitUntil: (promise: Promise<unknown>) => pending.push(promise),
            passThroughOnException: () => undefined,
            props: {},
        };
        const response = await handle(
            new Request(`${ORIGIN}${path}`, {
                headers: { 'CF-Connecting-IP': '203.0.113.7' },
                ...init,
            }),
            env,
            context
        );
        await Promise.all(pending);
        return response;
    }

    return { call, assets, limit, stored };
}
